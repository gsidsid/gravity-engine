"""Compare haul economics by running authored cases through the market example.

Every figure comes from the receipts of the release example. This script holds no
matching, tariff or fuel rules. It exits nonzero if any receipt fails to settle.
"""

import argparse
import copy
import csv
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
TARGET = ROOT / os.environ.get("CARGO_TARGET_DIR", "target")
RUNNER = TARGET / "release/examples/markets"
BUILD = "cargo build --release --locked -j 1 -p gravity-exchange --example markets"
REFUSED = re.compile(r"unexpected decision for (\S+), expected None, received Err\((\w+)\)")
MAX_PRICE = 9_007_199_254_740_991


class StudyError(Exception):
    """A receipt did not reconcile, or the example rejected its input."""


class Refused(StudyError):
    """The exchange refused a step that this study needs."""

    def __init__(self, refusal):
        super().__init__(f"{refusal['step']} was refused: {refusal['code']}")
        self.refusal = refusal


def require(ok, message):
    if not ok:
        raise StudyError(message)


class Run:
    """One scenario, extended a command at a time so each step can use receipts."""

    def __init__(self, runner, epoch, profile):
        self.runner, self.epoch, self.now = runner, epoch, 0
        self.document = {"epoch_us": str(epoch), "profile": profile, "steps": []}
        self.report = self.execute(self.document["steps"])
        self.refusals = []

    def execute(self, steps):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "scenario.json"
            path.write_text(json.dumps(self.document | {"steps": steps}))
            result = subprocess.run([str(self.runner), str(path)], capture_output=True, text=True)
        if result.returncode:
            raise StudyError(result.stderr.strip())
        return json.loads(result.stdout)

    def extend(self, step):
        steps = [*self.document["steps"], step]
        self.report = self.execute(steps)
        self.document["steps"] = steps

    def at(self, elapsed_us):
        if elapsed_us > self.now:
            self.extend({"At": {"elapsed_us": str(elapsed_us)}})
            self.now = elapsed_us

    def command(self, actor, name, action):
        """Return the outcome, or None after recording an actual refusal."""
        command = {"actor": actor, "id": name, "action": action}
        try:
            self.extend({"Command": command})
        except StudyError as error:
            match = REFUSED.search(str(error))
            if not match or match[1] != name:
                raise
            before = self.report
            # Replay with the refusal expected, which yields its receipt.
            self.extend({"Command": command | {"expect": match[2]}})
            for field in ("available_micro", "ships"):
                require(before[field] == self.report[field], f"{name}: refusal changed {field}")
            self.refusals.append({"step": name, "code": match[2]})
        decision = self.report["decisions"][-1]
        require(decision["id"] == name and decision["actor"] == actor, f"{name}: wrong receipt")
        return decision["result"].get("Ok")


def order(run, close_us, actor, name, side, site, good, lots, price, rest):
    # A carrier order lapses after one microsecond, so nothing unfilled stays reserved.
    expires = run.epoch + (close_us if rest else run.now + 1)
    terms = {"site": site, "good": good, "side": side, "lots": lots,
             "limit_micro": price, "expires_us": str(expires)}
    outcome = run.command(actor, name, {"Place": terms})
    if outcome is None:
        return None
    return [[f["lots"], f["lot_price_micro"]] for f in outcome["Order"]["fills"]]


def total(fills):
    return sum(lots * price for lots, price in fills)


def count(fills):
    return sum(lots for lots, _ in fills)


def leg(run, study, tag, route, plan, contract=None):
    """Refuel, buy, load, launch, deliver, unload, sell. Stop at a blocking refusal."""
    actors, ship, close = study["actors"], study["ship"], study["close_us"]
    carrier, good = actors["carrier"], route["good"]
    out = {"wanted": plan["lots"], "buys": [], "sales": [], "tariff": 0, "fuel": 0,
           "reward": 0, "done": False, "stopped": None}

    def stop(step):
        out["stopped"] = step
        return out

    if plan["refuel_lots"]:
        action = {"ship": ship, "lots": plan["refuel_lots"], "max_price_micro": MAX_PRICE}
        served = run.command(carrier, f"{tag}-refuel", {"Refuel": action})
        if served is None:
            return stop("refuel")
        run.at(int(served["Refueling"]["complete_us"]) - run.epoch)
        price = run.document["profile"]["ports"][route["from"]]["fuel_price_micro"]
        out["fuel"] = plan["refuel_lots"] * price
    if plan["lots"]:
        fills = order(run, close, carrier, f"{tag}-buy", "Buy", route["from"], good,
                      plan["lots"], plan["buy_limit_micro"], False)
        if fills is None:
            return stop("buy")
        out["buys"] = fills
        if not fills and contract is None:
            return stop("buy")
    bought = count(out["buys"])
    if bought and run.command(carrier, f"{tag}-load", {"Load": {
            "ship": ship, "good": good, "lots": bought}}) is None:
        return stop("load")
    run.at(run.now + plan.get("hold_us", 0))
    launched = run.command(carrier, f"{tag}-launch", {"Launch": {
        "ship": ship, "to": route["to"], "max_price_micro": MAX_PRICE, "sponsor": None}})
    if launched is None:
        return stop("launch")
    quote = launched["Launched"]["quote"]
    out["tariff"] = quote["charged_micro"]
    run.at(int(quote["arrival_us"]) - run.epoch)
    if contract is not None:
        run.at(run.now + contract["wait_us"])
        # A late delivery is refused, but the carrier can still sell its own cargo.
        if run.command(carrier, f"{tag}-deliver", {"Deliver": {"contract": contract["id"]}}):
            out["reward"] = contract["reward_micro"]
    if bought:
        require(run.command(carrier, f"{tag}-unload", {"Unload": {
            "ship": ship, "good": good, "lots": bought}}) is not None, "unload refused")
        fills = order(run, close, carrier, f"{tag}-sell", "Sell", route["to"], good,
                      bought, plan["sell_limit_micro"], False)
        if fills is None:
            return stop("sell")
        out["sales"] = fills
    out["done"] = True
    return out


def simulate(study, plan, runner):
    """Execute one plan and reconcile its receipts with the final balances."""
    actors, close = study["actors"], study["close_us"]
    carrier, supplier, buyer = actors["carrier"], actors["supplier"], actors["buyer"]
    there, back = study["outbound"], study["inbound"]
    profile = copy.deepcopy(study["profile"])
    lane = next(l for l in profile["lanes"] if (l["from"], l["to"]) == (there["from"], there["to"]))
    lane["base_price_micro"] = plan["tariff_base_micro"]
    lane["price_micro_per_kg"] = plan["tariff_per_kg_micro"]
    profile["ports"][there["from"]]["fuel_price_micro"] = plan["fuel_price_micro"]
    run = Run(runner, int(study["epoch_us"]), profile)

    books = [("out", there, supplier, buyer, plan)]
    if plan["return"] and plan["return"]["lots"]:
        books.append(("back", back, buyer, supplier, plan["return"]))
    for tag, route, seller, customer, book in books:
        for side, site, actor, levels in (("Sell", route["from"], seller, book["asks"]),
                                          ("Buy", route["to"], customer, book["bids"])):
            for i, (lots, price) in enumerate(levels):
                placed = order(run, close, actor, f"{tag}-{side.lower()}er-{i}", side, site,
                               route["good"], lots, price, True)
                if placed is None:
                    raise Refused(run.refusals[-1])
                require(placed == [], f"authored {side} level {i} did not rest")
    if plan["own_bid"]:
        lots, price = plan["own_bid"]
        placed = order(run, close, carrier, "own-bid", "Buy", there["to"], there["good"],
                       lots, price, True)
        require(placed == [], "own bid did not rest")
    contract = None
    if plan["contract"]:
        contract = dict(plan["contract"])
        offered = run.command(supplier, "offer", {"Offer": {
            "kind": {"Freight": {"origin": there["from"]}}, "destination": there["to"],
            "good": there["good"], "lots": contract["lots"],
            "reward_micro": contract["reward_micro"],
            "collateral_micro": contract["collateral_micro"],
            "accept_by_us": str(run.epoch + 1),
            "deliver_by_us": str(run.epoch + contract["deliver_by_us"])}})
        require(offered is not None, "authored contract was refused")
        contract["id"] = offered["Contract"]
        accept = {"contract": contract["id"], "ship": study["ship"]}
        require(run.command(carrier, "accept", {"Accept": accept}) is not None,
                "authored acceptance was refused")

    legs = [leg(run, study, "out", there, plan, contract)]
    if plan["return"] and legs[0]["done"]:
        legs.append(leg(run, study, "back", back, plan["return"]))
    # Every order and contract ends by the close, so no credit is left in escrow.
    require(run.now < close, "case runs past the authored close")
    run.at(close)
    return settle(study, plan, run, legs)


def settle(study, plan, run, legs):
    report, audit = run.report, run.report["audit"]
    carrier, supplier, buyer = (study["actors"][k] for k in ("carrier", "supplier", "buyer"))
    start = {k: v["credit_micro"] for k, v in study["profile"]["participants"].items()}
    final = report["available_micro"]
    defaulted = any(e["kind"] == "Default" and e["actor"] == carrier for e in report["events"])
    sums = {key: sum(l[key] for l in legs) for key in ("tariff", "fuel", "reward")}
    sales = sum(total(l["sales"]) for l in legs)
    purchases = sum(total(l["buys"]) for l in legs)
    lost = plan["contract"]["collateral_micro"] if defaulted else 0
    gross = sales + sums["reward"]
    net = gross - purchases - sums["tariff"] - sums["fuel"] - lost

    # The supplier sells outbound and buys the return cargo. The buyer does the reverse.
    traded = total(legs[0]["buys"]) - sum(total(l["sales"]) for l in legs[1:])
    returned = sum(total(l["buys"]) for l in legs[1:]) - total(legs[0]["sales"])
    moved = {k: final[k] - start[k] for k in start}

    require(moved[str(carrier)] == net,
            f"carrier balance moved {moved[str(carrier)]}, receipts say {net}")
    require(sum(final.values()) == sum(start.values()) == audit["totals"]["1"],
            "credits were created, lost or left in escrow")
    require(audit["active_orders"] == 0, "an order is still open")
    require(audit["rejected"] == len(run.refusals), "refusal count differs from the audit")
    require(audit["defaults"] == int(defaulted), "default count differs from the audit")
    require(audit["deliveries"] == int(sums["reward"] > 0), "reward paid without one delivery")
    if plan["contract"]:
        require(defaulted != (sums["reward"] > 0), "contract neither settled nor defaulted once")
    # The supplier is also the customer of any contract.
    for name, actor, expected in (("supplier", supplier, traded + lost - sums["reward"]),
                                  ("buyer", buyer, returned)):
        require(moved[str(actor)] == expected,
                f"{name} balance moved {moved[str(actor)]}, receipts say {expected}")

    complete = all(l["done"] for l in legs)
    stopped = next((f"{t}-{l['stopped']}" for t, l in zip(("out", "back"), legs) if l["stopped"]), None)
    return {
        "status": "completed" if complete else "infeasible",
        "stopped_at": stopped,
        "refusals": run.refusals,
        "contract": None if not plan["contract"] else "defaulted" if defaulted else "delivered",
        "legs": [{
            "wanted_lots": l["wanted"], "bought_lots": count(l["buys"]),
            "sold_lots": count(l["sales"]), "unsold_lots": count(l["buys"]) - count(l["sales"]),
            "buy_fills": l["buys"], "sale_fills": l["sales"],
        } for l in legs],
        "sales_micro": sales, "reward_micro": sums["reward"], "gross_micro": gross,
        "purchases_micro": purchases, "tariff_micro": sums["tariff"], "fuel_micro": sums["fuel"],
        "collateral_lost_micro": lost, "net_micro": net,
        "fuel_burned_lots": audit["burned_lots"],
        "fuel_left_lots": report["ships"][study["ship"]]["fuel_lots"],
    }


def break_even(study, plan, row, runner):
    """Solve for one input at a time, then confirm each answer with new receipts."""
    if row["status"] != "completed":
        return None
    net, sold = row["net_micro"], row["legs"][0]["sold_lots"]
    out = {"sale_price_micro": None, "tariff_base_micro": None, "fuel_price_micro": None}

    unavailable = {}

    def rerun(**change):
        again = simulate(study, plan | change, runner)
        if again["stopped_at"] and again["refusals"]:
            raise Refused(again["refusals"][-1])
        require(again["status"] == "completed", f"break-even rerun stopped: {change}")
        return again["net_micro"]

    def confirm(field, value, check):
        """Keep a value only if new runs could test it. Lack of credit prevents that."""
        try:
            check(value)
            out[field] = value
        except Refused as error:
            if error.refusal["code"] != "Funds":
                raise
            unavailable[field] = error.refusal

    def sale(price):
        at = lambda p: rerun(bids=[[sold, p]], sell_limit_micro=1)
        require(at(price) >= 0, "break-even sale price loses money")
        require(price == 1 or at(price - 1) < 0, "a lower sale price also breaks even")

    def tariff(base):
        require(rerun(tariff_base_micro=base) == 0, "break-even tariff does not net zero")

    def fuel(price):
        require(rerun(fuel_price_micro=price) >= 0, "break-even fuel price loses money")
        require(rerun(fuel_price_micro=price + 1) < 0, "a higher fuel price also breaks even")

    if sold:
        # One price for the lots that sold. Unsold lots stay unsold.
        price = -((net - total(row["legs"][0]["sale_fills"])) // sold)
        if price > 0:
            confirm("sale_price_micro", price, sale)
    base = plan["tariff_base_micro"] + net
    if base >= 0:
        confirm("tariff_base_micro", base, tariff)
    if plan["refuel_lots"]:
        price = plan["fuel_price_micro"] + net // plan["refuel_lots"]
        if price > 0:
            confirm("fuel_price_micro", price, fuel)
    return out | ({"unavailable": unavailable} if unavailable else {})


def study_rows(study, runner):
    names = [case["name"] for case in study["cases"]]
    require(len(set(names)) == len(names), "repeated case name")

    def row(case):
        try:
            unknown = set(case["set"]) - set(study["base"])
            require(not unknown, f"unknown setting {sorted(unknown)}")
            plan = study["base"] | case["set"]
            result = simulate(study, plan, runner)
            result["break_even"] = break_even(study, plan, result, runner)
        except StudyError as error:
            raise StudyError(f"{case['name']}: {error}") from error
        return {"name": case["name"], "changed": case["set"]} | result

    # Two small processes at a time. Row order follows the study file.
    with ThreadPoolExecutor(2) as pool:
        return list(pool.map(row, study["cases"]))


def flatten(row):
    first = row["legs"][0]
    codes = " ".join(f"{r['step']}:{r['code']}" for r in row["refusals"])
    even = row["break_even"] or {}
    reasons = {k: f"unavailable {r['step']}:{r['code']}"
               for k, r in even.get("unavailable", {}).items()}
    return {
        "name": row["name"], "status": row["status"], "stopped_at": row["stopped_at"] or "",
        "refusals": codes, "contract": row["contract"] or "",
        **{k: first[k] for k in ("wanted_lots", "bought_lots", "sold_lots", "unsold_lots")},
        **{k: v for k, v in row.items() if k.endswith("_micro") or k.startswith("fuel_")},
        **{f"break_even_{k}": reasons.get(k, even.get(k)) for k in (
            "sale_price_micro", "tariff_base_micro", "fuel_price_micro")},
    }


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("study", nargs="?", type=Path, default=HERE / "study.json")
    parser.add_argument("--runner", type=Path, default=RUNNER, help="release market example")
    parser.add_argument("--csv", action="store_true", help="one flat line per case")
    args = parser.parse_args(argv)
    if not args.runner.is_file():
        sys.exit(f"{args.runner} is missing. Build it with:\n{BUILD}")
    source = args.study.read_bytes()
    try:
        study = json.loads(source)
        rows = study_rows(study, args.runner)
    except StudyError as error:
        sys.exit(f"study failed: {error}")
    if args.csv:
        flat = [flatten(row) for row in rows]
        writer = csv.DictWriter(sys.stdout, flat[0], lineterminator="\n")
        writer.writeheader()
        writer.writerows(flat)
    else:
        digest = hashlib.sha256(source).hexdigest()
        print(json.dumps({"study_sha256": digest, "rows": rows}, indent=2))


if __name__ == "__main__":
    main()

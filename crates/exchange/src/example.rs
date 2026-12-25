//! Data-driven headless demonstration. Actor IDs here are sealed fixture
//! identities. An online host instead supplies its own authenticated principal.
use super::*;
use std::result::Result as StdResult;

pub const SCENARIO: &str = include_str!("../../../examples/markets/route.json");

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Scenario {
    #[serde(with = "instant")]
    pub epoch_us: i64,
    pub profile: Profile,
    pub steps: Vec<Step>,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub enum Step {
    At {
        #[serde(with = "instant")]
        elapsed_us: i64,
    },
    Command {
        actor: Actor,
        id: String,
        action: Action,
        #[serde(default)]
        expect: Option<Error>,
    },
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Decision {
    pub actor: Actor,
    pub id: String,
    #[serde(with = "instant")]
    pub at_us: i64,
    pub result: Result<Outcome>,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct RouteReport {
    pub rules: String,
    pub decisions: Vec<Decision>,
    pub events: Vec<Event>,
    pub available_micro: BTreeMap<Actor, u64>,
    pub ships: BTreeMap<Id, ShipView>,
    pub audit: Audit,
}
pub fn scenario() -> StdResult<Scenario, String> {
    serde_json::from_str(SCENARIO).map_err(|e| e.to_string())
}
pub fn route() -> StdResult<RouteReport, String> {
    run(scenario()?)
}
pub fn run(scenario: Scenario) -> StdResult<RouteReport, String> {
    let Scenario {
        epoch_us,
        profile,
        steps,
    } = scenario;
    if steps.len() > MAX_RECORDS {
        return Err("scenario step budget exceeded".into());
    }
    let mut market = Market::new(profile, epoch_us).map_err(|e| e.to_string())?;
    let mut decisions = Vec::new();
    let mut events = Vec::new();
    for step in steps {
        match step {
            Step::At { elapsed_us } => {
                let at = epoch_us
                    .checked_add(elapsed_us)
                    .ok_or("timeline overflow")?;
                events.extend(market.advance(at).map_err(|e| e.to_string())?);
            }
            Step::Command {
                actor,
                id,
                action,
                expect,
            } => {
                let result = market.execute(actor, &id, &action);
                if result.as_ref().err() != expect.as_ref() {
                    return Err(format!(
                        "unexpected decision for {id}, expected {expect:?}, received {result:?}"
                    ));
                }
                decisions.push(Decision {
                    actor,
                    id,
                    at_us: market.now(),
                    result,
                });
            }
        }
    }
    let mut available_micro = BTreeMap::new();
    let mut ships = BTreeMap::new();
    for &actor in market.state.profile.participants.keys() {
        let view = market.view(actor).map_err(|e| e.to_string())?;
        available_micro.insert(actor, view.available_micro);
        ships.extend(view.ships);
    }
    let audit = market.audit().map_err(|e| e.to_string())?;
    Ok(RouteReport {
        rules: RULES.into(),
        decisions,
        events,
        available_micro,
        ships,
        audit,
    })
}

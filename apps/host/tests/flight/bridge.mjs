// Test process only. No flight codecs are imported by the web application.
import {readFileSync} from "node:fs"
import assert from "node:assert/strict"
import {fromBinary, fromJson, toBinary, toJson} from "@bufbuild/protobuf"
import {EnvelopeSchema, Disposition} from "./flight.v1_pb.ts"

const arm = JSON.parse(readFileSync(new URL("../../../../examples/orbital/contracts/arm-plan.json", import.meta.url)))
function checked(bytes) {
  if (bytes.length > 65_536) throw Error("size")
  const envelope = fromBinary(EnvelopeSchema, bytes)
  const p = envelope.payload
  if (p.case === "planReceipt" && ![Disposition.SCHEDULED,Disposition.REJECTED,Disposition.CANCELLED].includes(p.value.disposition)) {
    throw Error("unknown disposition")
  }
  return envelope
}
switch (process.argv[2]) {
  case "arm": {
    const a = fromJson(EnvelopeSchema,arm)
    assert.equal(a.payload.value.burns[0].startUs,9007199255740993n)
    process.stdout.write(toBinary(EnvelopeSchema,a))
    break
  }
  case "echo": {
    const msg = checked(readFileSync(0))
    if (msg.payload.case === "armPlan") {
      assert.deepEqual(toJson(EnvelopeSchema,msg,{useProtoFieldName:true}),arm)
    } else {
      assert.equal(msg.payload.case,"planReceipt")
      assert.equal(msg.payload.value.disposition,Disposition.SCHEDULED)
      assert.equal(msg.payload.value.effectiveUs,9007199255740993n)
    }
    process.stdout.write(toBinary(EnvelopeSchema,msg))
    break
  }
  case "reject":
    assert.throws(()=>checked(readFileSync(0)))
    break
  default:
    throw Error("unknown test direction")
}

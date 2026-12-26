fn main() {
    let kit = "../../examples/orbital/contracts";
    let own = "../../apps/universe/proto";
    println!("cargo:rerun-if-changed={kit}/flight.v1.proto");
    println!("cargo:rerun-if-changed={own}/operations.proto");
    prost_build::compile_protos(&[format!("{own}/operations.proto")], &[own, kit])
        .expect("generate orbital messages");
}

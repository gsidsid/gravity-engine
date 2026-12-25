fn main() {
    let kit = "../../examples/orbital/contracts";
    println!("cargo:rerun-if-changed={kit}/flight.v1.proto");
    println!("cargo:rerun-if-changed=proto/operations.proto");
    prost_build::compile_protos(&["proto/operations.proto"], &["proto", kit])
        .expect("generate application protocol");
}

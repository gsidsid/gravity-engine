fn main() {
    println!("cargo:rerun-if-changed=relay.proto");
    prost_build::compile_protos(&["relay.proto"], &["."])
        .expect("compile relay bindings with protoc");

    if std::env::var_os("CARGO_FEATURE_FLIGHT_CONTRACT_TEST").is_some() {
        let dir = "../../examples/orbital/contracts";
        let file = format!("{dir}/flight.v1.proto");
        println!("cargo:rerun-if-changed={file}");
        prost_build::compile_protos(&[file], &[dir]).expect("test-only flight bindings");
    }
}

fn main() {
    println!("cargo:rerun-if-changed=proto/session.proto");
    prost_build::compile_protos(&["proto/session.proto"], &["proto"])
        .expect("compile the shared binary envelope");
}

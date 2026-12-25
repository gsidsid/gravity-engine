use gravity_fleet::Access;
use gravity_workshop::Blueprint;
use serde_json::json;
use std::path::Path;
fn run() -> Result<serde_json::Value, String> {
    let args = std::env::args().skip(1).collect::<Vec<_>>();
    let fields = args.iter().map(|x| x.as_str()).collect::<Vec<_>>();
    Ok(match fields.as_slice(){
        ["schema"]=>Blueprint::schema(),
        ["inspect",path]=>json!(Blueprint::load(Path::new(path))?.compile(Access::SharedService)?),
        ["normalize",path]=>{
            let doc=Blueprint::load(Path::new(path))?;
            let build=doc.compile(Access::SharedService)?;
            json!({"source":doc,"actors":build.actors,"physics":build.physics,"display":build.display})
        },
        ["pack",path,out]=>json!(Blueprint::load(Path::new(path))?.publish(Path::new(out))?),
        ["revise",path,changes]=> {
            let patch=gravity_content::parse(&gravity_content::read(Path::new(changes))?)?;
            json!(Blueprint::load(Path::new(path))?.revise(&patch)?)
        },
        ["migrate",path]=>json!(Blueprint::migrate(&gravity_content::read(Path::new(path))?)?),
        _=>return Err("expected schema | inspect SRC | pack SRC DIR | revise SRC PATCH | migrate SRC | normalize SRC".into())
    })
}
fn main() {
    match run() {
        Ok(value) => println!("{value}"),
        Err(e) => {
            eprintln!("{}", json!({"error":e}));
            std::process::exit(2);
        }
    }
}

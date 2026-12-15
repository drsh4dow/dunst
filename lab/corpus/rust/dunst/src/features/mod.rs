mod log;
mod report;
mod select;

type Command = fn(&[String]) -> Result<String, &'static str>;

pub(crate) const COMMANDS: &[(&str, Command)] = &[
    ("log", log::run),
    ("report", report::run),
    ("select", select::run),
];

# Security

## Report a problem

Please don't open a public issue. Email **quantoxtofficial@gmail.com** with "Security" in the subject, and include:

- what an attacker could do
- steps to make it happen
- the commit you tested and your system

We'll reply by email, and credit you when the fix is out if you'd like that. Only the latest `master` gets fixes.

## What to know

The studio runs coding agents as you, on your computer, and that is by design. By default it listens on `127.0.0.1` only. With
`--lan`, anyone on your network who has the code can run commands on your computer. See "Security notes" in the [README](README.md).

Worth reporting: getting into the studio without the code, another website controlling it, reading files outside the
project through it, or a brief or job file that runs commands by itself.

# Security

Trace is a portfolio project. Its live demo holds sample data only: please do not enter real personal data or passwords.

## Reporting a vulnerability

Open an [issue](https://github.com/dropeo/Trace/issues) that says which part is affected, without the steps to
exploit it, and ask for a private contact. The details are then shared in private.

Only the latest version on the default branch is maintained.

## In scope

- The web app: it runs in the browser and has no server of its own.
- Anything a GitHub account can write (names, bios, commit messages, file names) that ends up as code or markup here.

## What already protects the project

- No sign-in and no token: only public data is read, straight from the GitHub API.
- Results are not sent anywhere. The browser keeps the theme, the language, the ranking and the time of the last lookup.
- Texts from GitHub are shown as text. A strict Content Security Policy with Trusted Types backs that up.
- File names cannot write instructions into the generated skills.

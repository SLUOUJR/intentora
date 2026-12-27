# Security

## Reporting a vulnerability

Please report privately, not in a public issue: open the repository's **Security** tab and choose **Report a vulnerability**. Include the version, the steps to reproduce and what an attacker gains.

Only the latest version receives fixes.

## Checking a download

Get Intentora only from [github.com/SLUOUJR/intentora](https://github.com/SLUOUJR/intentora). Anyone can copy a public project, so a copy from elsewhere may have been changed.

Archives on the releases page are built by GitHub from a commit in this repository, and GitHub signs a record of it. To check one, with the [GitHub CLI](https://cli.github.com/):

```bash
gh attestation verify intentora-0.0.4.zip --repo SLUOUJR/intentora
```

An altered or repackaged archive fails this check. After you unpack it, the server also compares the files with the list inside the archive each time it starts, writes any difference to its log and shows it on the Admin page. That second check finds files changed later on your computer. It is not proof of origin, because whoever repackages the app can rewrite the list too.

## What protects an installation

- **Ownership.** The first account is the owner, and there can be only one; the database itself refuses a second. From any device other than the computer running the server, creating it needs the setup code printed in the server's log.
- **Sign-in.** Passwords are hashed with scrypt and easily guessed ones are refused. Two-step sign-in works with any authenticator app, each code works once, and recovery codes are stored hashed. Attempts are limited per address and per account.
- **Sessions.** Cookies are HttpOnly and SameSite=Strict, only a hash of the token is stored, and every device can be seen and signed out. Changing the password signs out the others.
- **Access.** Every query is limited to the signed-in account. Admins see counts and sizes, not designs. Permissions are checked on the server for every request.
- **Links.** Invitation and password reset links work once, expire, and carry their token after the `#`, which browsers do not send to servers.
- **Data on disk.** The data folder is readable only by the account that runs the server (on Windows, by the folder's own permissions). Two-step secrets are encrypted with a key kept outside the database. Projects are not encrypted, so protect the computer and its backups.

## Limits to know about

- The server speaks plain HTTP. Put an HTTPS proxy in front of it for anything beyond this computer or a private encrypted network.
- Create the owner account before you put a proxy in front of the server. A proxy that hides that it is forwarding makes visitors look local, and they would not be asked for the setup code.
- Behind your own proxy, set `INTENTORA_TRUST_PROXY=1` so limits count each visitor and not the proxy. Set it only if the proxy adds `X-Forwarded-For` itself.
- Rate limits are kept in memory for one server process and start again when it restarts.
- Someone who controls the computer that runs Intentora controls its data.

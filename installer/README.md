# TeamRoster installer

`roster-installer.sh` installs TeamRoster on a new Ubuntu server (20.04 or later), or updates one it installed before.

```bash
scp roster-installer.sh user@NEW-SERVER:
ssh -t user@NEW-SERVER 'sudo bash roster-installer.sh'
```

- Full steps: `docs/INSTALLATION-GUIDE.pdf`.
- On GitHub, use the **Download raw file** button. Do not copy and paste the text or save it in an editor: that damages it.
- After changing the code, make it again with `bash installer/build.sh` and commit the new file.
- Not for 172.30.3.82, which was set up by hand. Update it as described in `docs/INSTALLATION.md`, section 4.

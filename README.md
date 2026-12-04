# Iris Apps

The list of apps in **Iris Apps**, the app store inside [Iris](https://github.com/brathu/iris), a console-style interface for Windows PCs.

Iris reads [`catalog.json`](catalog.json) from this repository. Each entry is one app: Iris shows it under **Stores → Apps → Iris Apps**, downloads its installer from the app's own GitHub release, checks the checksum, installs it silently and puts it into the library next to your games.

## Which apps get in

Iris Apps is small and hand-picked on purpose. An app gets in when all of this is true:

1. **It works fully with a controller.** Everything you need, from the first start to daily use, works without a mouse or keyboard. "Mostly" is not enough.
2. **It is open source**, with a license that allows it (for example MIT, GPL, Apache).
3. **It has an official Windows installer** (NSIS or Inno Setup) in the **GitHub release of the project itself**. Iris only downloads from there, never from mirrors or other sites.
4. **The installer can run silently** and installs for the current user, without admin rights. Inno Setup installers may also install for all users; Windows then asks for admin rights.
5. **It is useful on a TV with a controller**: video, music, streaming, social, tools for the couch.

Not in scope: emulators, game launchers, and tools that change how controllers work.

## Suggest an app

Open an [issue with the template "Suggest an app"](../../issues/new/choose). You do not need to write the entry yourself.

If you want to add it yourself, send a pull request that changes `catalog.json` (and adds the icon). The check below runs on every pull request.

## An entry

```json
{
  "id": "vacuumtube",
  "name": "VacuumTube",
  "category": "video",
  "tagline": "YouTube's TV interface as an app, with an ad blocker",
  "description": "What the app does and how it works with a controller.",
  "color": "#d92b2b",
  "icon": "icons/vacuumtube.svg",
  "screenshots": [],
  "license": "MIT",
  "repo": "shy1132/VacuumTube",
  "website": "https://github.com/shy1132/VacuumTube",
  "version": "2.1.1",
  "installer": {
    "url": "https://github.com/shy1132/VacuumTube/releases/download/v2.1.1/VacuumTube-Setup.exe",
    "sha256": "bb9299b7712a2d1d32c02e1165e3a6776cfa2e80dfa05e098049892decac7b1d",
    "size": 241085193,
    "type": "nsis",
    "scope": "user"
  },
  "exe": "%LOCALAPPDATA%\\Programs\\vacuumtube\\VacuumTube.exe"
}
```

| Field | Meaning |
| --- | --- |
| `id` | Lower case letters, digits and `-`. Never changes once the app is in the list, because Iris remembers installed apps by it. |
| `name`, `tagline`, `description` | Name, one sentence for the tile (at most 120 characters), longer text for the detail page. |
| `category` | `video`, `music`, `streaming`, `social` or `tools`. |
| `color` | Brand color as `#rrggbb`. The tile in Iris is drawn in it. |
| `icon` | Path to the icon in this repository (`icons/`), square, PNG or SVG, at most 1 MB. SVG without scripts. |
| `screenshots` | Paths to screenshots in this repository (`screenshots/`), optional, at most 8. |
| `license` | License of the app, as an SPDX name. |
| `repo` | `owner/name` of the app on GitHub. |
| `website` | Optional, `https://` only. |
| `version` | The version the installer installs. Iris offers an update when this changes. |
| `installer.url` | `https://github.com/<repo>/releases/download/<tag>/<file>.exe`. Nothing else is accepted. |
| `installer.sha256`, `installer.size` | Checksum and size in bytes of exactly that file. |
| `installer.type` | `nsis` (Iris runs it with `/S`) or `inno` (`/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-`). |
| `installer.scope` | `user`, or `machine` for Inno Setup installers that install for all users. |
| `exe` | Where the program is after the install. Starts with `%LOCALAPPDATA%`, `%PROGRAMFILES%` or `%PROGRAMFILES(X86)%`. |

Get the checksum on Windows with `certutil -hashfile <file> SHA256`, or in PowerShell with `Get-FileHash <file>`.

### A new version

Change `version`, `installer.url`, `installer.sha256` and `installer.size`, and set `updated` at the top of the file to today's date.

## The check

```
node tools/validate.js              # format, fields, images
node tools/validate.js --download   # also download every installer and compare size and SHA-256
```

The check needs Node 18 or newer and nothing else. It is stricter than Iris: Iris quietly leaves out an entry it does not accept, the check fails on it. GitHub Actions runs it with `--download` on every push and pull request.

## License

The catalog and the tools are under the [MIT License](LICENSE). Icons and screenshots belong to their apps and are used under the apps' own licenses; see [icons/ATTRIBUTION.md](icons/ATTRIBUTION.md).

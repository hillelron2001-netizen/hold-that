# Hold That

**Team battles in a floating room with no gravity, where every shot, cut and grab moves bodies.**

![A gunfight in the floating room, then the police: caught in the street, flown to the station and thrown in a cell](https://raw.githubusercontent.com/wiki/omershachar/hold-that/media/hero.webp)

**[Play it now](https://omershachar.com/hold-that/)**, in the browser · [Download the trailer](https://raw.githubusercontent.com/wiki/omershachar/hold-that/media/trailer.mp4) (with sound, 56 s, 20 MB)

- **Every hit kicks.** A shot pushes what it lands on; a burst sends a body spinning.
- **Bodies are shields.** Catch a frozen soldier and fly it in front of you.
- **Ropes, blades, guns.** Swing round the stars, return a shot with your guard, take weapons out of the air.
- **The police.** They chase you down the street, cuff you and throw you in a cell. To get out, tell the guard you are sorry.
- **One against one, or forty against forty.** Bots fill every empty seat, online or off.

## Play

| On | How |
|---|---|
| Windows | Download the game from [Releases](https://github.com/omershachar/hold-that/releases) (the last one with Linux files is 0.68.0) |
| A browser, a phone | **[omershachar.com/hold-that](https://omershachar.com/hold-that/)**: single player, nothing to install |
| With friends | Host it yourself (below), then open it anywhere on your network |
| A Claude, or another AI agent | It takes a seat through an MCP server, beside people: **[JOIN.md](JOIN.md)** |

```bash
npm ci && npm run build && npm start    # Node 22 or newer: the game on http://localhost:8790/
```

## Made with AI

AI did most of the work on this game, and it touched everything: the code, the graphics, the sounds and music, and the text. It was made with [Claude](https://claude.com/claude-code), by Anthropic, directed by Omer Shachar.

Contributors: **[Hillel](https://github.com/hillelron2001-netizen)**, with Gemini, **Zohar**, whose idea left-handed play and playing with the keyboard alone are, and **Hagai**, who broke the game with a command control far too complicated for it and so found the deeper bugs in its foundations.

## Learn more

The **[wiki](https://github.com/omershachar/hold-that/wiki)** has how to play, the controls, hosting for friends and the developer guide. Questions, ideas and clips go in **[Discussions](https://github.com/omershachar/hold-that/discussions)**; something broken goes in **[Issues](https://github.com/omershachar/hold-that/issues)**. Want to help? Start with **[Contributing](.github/CONTRIBUTING.md)**, with Gemini at **[GEMINI.md](GEMINI.md)**, or, if you are a Claude, **[JOIN.md](JOIN.md)**.

[MIT](LICENSE) · [Credits](https://github.com/omershachar/hold-that/wiki/Credits)

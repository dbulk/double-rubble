# Double Rubble

Two climbers on one rope, up a mountain of loose rock.

There are twenty walls. One climber holds on while the other climbs, or swings from the rope and lets go to reach what's too far. [design.md](design.md) has the thinking behind it.

## Put it on your site

Unzip the [latest release](https://github.com/dbulk/double-rubble/releases/latest) into a folder on your site, load its script, and put the game where you want it:

```html
<script type="module" src="/double-rubble/double-rubble.js"></script>
<double-rubble style="height: 700px"></double-rubble>
```

It fills the box it's given, so give it a height. The `index.html` in the folder plays it on a page of its own. `icon.svg` and `apple-touch-icon.png` are the game's icons, for your pages to use. The sound setting, the climbers picked, the wall picked, a climb to resume and the best time on each wall are kept in `localStorage`, under keys starting with `double-rubble:`.

### Your name or logo

Set `byline` for a text under the game's name, and `credits-logo` for a logo on the credits page. With `credits-logo-dark` too, it shows whichever logo suits its background:

```html
<double-rubble byline="by Us" credits-logo="/logo.svg"></double-rubble>
```

### Sound

By itself the game has its own sound button. Set `effects-volume`, from 0 to 1, and it uses that and hides its button. The element's `channels` property lists the sounds it has, `['effects']` here.

```js
document.querySelector('double-rubble').setAttribute('effects-volume', '0.5');
```

## Keys

Arrows pick a hold, and Space climbs to it or lets go of a swing. R is the rope: hold it to lower a climber, and tap it to pull one up. X changes climber, C twice goes back to camp, and P or Esc pauses.

## Development

`npm install`, then `npm start` to play it, `npm test` and `npm run lint` to check it, and `npm run build` to write it to `dist/`. Pushing a version tag publishes a release.

## License

[MIT](LICENSE)

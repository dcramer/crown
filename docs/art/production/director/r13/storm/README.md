# Round 13: the ley storm as weather, not a filter

From the round-13 pass (a ley storm by day in the Horn and Wellwrought game): under a storm, the whole land went one mauve,
with roads pink and rock lilac. The screen grade halved the colour and then tinted it red over blue
(`src/render/Renderer.ts`), so sward, grass, road and forest stopped parting. It read as a colour filter over the map,
not weather.

Now the cast is cold and dark, with only a breath of violet, and keeps a little more of the land's own colour. The violet
belongs to the sky, the rain and the lightning, which are unchanged. Team colours, glows and the living still hold
as before. At night the change is small: a little less lilac on rock and road.

- `storm-third-1x.jpg`, `storm-hall-1x.jpg`: main left, branch right; by day, then at night; the storm held at full
  cast without a flash.
- `calm-vs-storm-1x.jpg`: the branch, calm and in the storm, by day.

One line of constants; no shader work added.

"use strict";
/* LOCATIONS: the spots that one saves, and the way back to one of them (helpers.web.locations). On one side the arrow
   and how far it is, on the other the list, and two buttons. Loaded after the group, whose keys it writes with. */
(() => {
const READY = ["Base", "Mine", "Cave", "Loot", "Ambush", "Enemy base", "Ship", "Meeting point"];
const touch = (el, act) => { el.addEventListener("click", act); return el; };
const post = what => fetch("spots", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(what) })
  .then(answer => answer.json()).then(({ why }) => { if (why) note(why, 4000); return !why; }).catch(() => { note("Cannot reach the PC"); return false; });
const AT = document.querySelector("svg").namespaceURI;
const drawn = (name, what) => { const one = document.createElementNS(AT, name); for (const key in what) one.setAttribute(key, what[key]); return one; };
const own = name => /^Spot \d+$|^(near|about) |^\d[\d.,]* k?m from /.test(name) || READY.includes(name) ? "" : "given";  // a name that somebody wrote is not translated

/* ---- the way: an arrow that turns with the ship, and how far ---- */
function wayOf(box) {
  const dial = make("div", "", "dial"), face = drawn("svg", { viewBox: "-50 -50 100 100" }), arrow = drawn("path", { d: "M0-37 23 27 0 14-23 27z", class: "arrow" });
  face.append(drawn("circle", { r: 47, class: "rim" }), drawn("path", { d: "M0-49v9", class: "ahead" }), arrow);
  const inside = make("b", "", "inside");
  dial.append(face, inside);
  const words = make("div", "", "way-words"), name = make("b", "", "way-name"), far = make("div", "", "way-far num"), says = make("span", "", "way-says");
  words.append(name, far, says);
  box.append(dial, words);
  let turned = 0;
  return spots => {
    const way = spots.way, turn = way && way.turn;
    toggle(box, "none", !way);
    toggle(box, "arrives", way && way.tone === "here");
    toggle(box, "waits", way && way.tone === "wait");
    toggle(box, "lost", way && way.lost);
    toggle(dial, "blind", turn == null);
    toggle(dial, "straight", turn === 0);
    if (turn != null) {
      turned += ((turn - turned) % 360 + 540) % 360 - 180;  // the short way round
      arrow.style.transform = `rotate(${turned}deg)`;
    }
    say(inside, !way || turn != null ? "" : way.tone === "here" ? "\u2713" : way.heading || "?");
    say(name, way ? way.name : spots.list.length ? "Where to?" : "No location saved");
    name.className = "way-name " + (way ? own(way.name) : "");
    const [figure, unit] = way && way.far ? way.far.split(" ") : ["", ""];
    say(far, !way ? "" : way.tone === "here" ? "HERE" : figure, way && way.tone === "here" ? "" : unit);
    say(says, !way ? spots.list.length ? "Touch one of the list and the arrow takes you there." : "Save where you are, and the arrow brings you back whenever you want."
      : way.elsewhere ? `It is on ${way.planet}` : way.tone === "wait" ? "Touch Update position to know how far it is" : way.tone === "here" ? "You have arrived"
      : way.lost ? "Old figure: touch Update position" : way.old ? "Touch Update position: it has been a long way" : turn === 0 ? "Straight on" : turn != null ? `${Math.abs(turn)}\u00b0 to the ${turn > 0 ? "right" : "left"}`
      : spots.ask && !spots.ask.known ? "No arrow on this planet yet" : way.heading ? `Heading ${way.heading}` : way.since ? `Read ${way.since}` : "");
  };
}

/* ---- the page ---- */
const list = $("spot-list"), acts = $("spot-acts"), tellWay = wayOf($("way"));
const save = touch(make("button", "Save this location", "main-one"), () => { doing = null; post({ do: "save" }); again(); });
const ask = touch(make("button", "Update position"), () => post({ do: "ask" }));
const says = make("div", "", "spot-says");
acts.append(save, ask);
$("spots").append(says);
let last = null, doing = null, was = "", sure = false, fars = {};  // doing: null, or {what: "one" | "write" | "where", id}
const again = () => { was = ""; if (last) showSpots(last); };
const back = () => { doing = null; sure = false; again(); };

function row(one) {
  const line = make("div", "", "spot" + (one.chosen ? " chosen" : "")), words = make("button", "", "spot-words"), under = make("span");
  under.append(make("i", one.planet, "given"));
  words.append(make("b", one.name, own(one.name)), under);
  touch(words, () => post(one.chosen ? { do: "stop" } : { do: "go", id: one.id }));
  line.append(words, fars[one.id] = make("em", one.far, "spot-far"), touch(make("button", "\u22ef", "spot-more"), () => { doing = { what: "one", id: one.id }; again(); }));
  return line;
}
function details(one) {
  const box = make("div", "", "spot-one"), buttons = make("div", "", "spot-buttons");
  buttons.append(
    touch(make("button", one.chosen ? "Stop following" : "Take me there", "main-one"), () => { post(one.chosen ? { do: "stop" } : { do: "go", id: one.id }); back(); }),
    touch(make("button", "Rename"), () => { doing = { what: "write", id: one.id, entry: { title: "Name", value: "", most: 40, secret: false, does: "Save", small: false, seen: true } }; again(); }),
    touch(make("button", sure ? "Delete it?" : "Delete", sure ? "sure" : ""), () => { if (sure) { post({ do: "forget", id: one.id }); back(); } else { sure = true; again(); } }),
    touch(make("button", "Back"), back));
  box.append(make("b", one.name, own(one.name)), make("span", one.planet, "given"), buttons);
  return box;
}
function where(asked) {
  const box = make("div", "", "spot-ask");
  box.append(make("p", asked.known === "taught" ? "It was made exact by itself, with the place that the game says. If you had landed at another, touch it." : asked.known ? "On this planet the arrow may be up to 3 km off. If you had landed at one of these when you updated, touch it and it will be exact." : asked.places.length ? "Where were you when you saved or updated? Touch it, and there will be an arrow on this planet." : "Land at a place with a name, touch Update position, and look here again."));
  for (const [number, name] of asked.places) box.append(touch(make("button", name, "given"), async () => { if (await post({ do: "here", id: number })) back(); }));
  box.append(touch(make("button", "Back", "quiet"), back));
  return box;
}
function showSpots(next) {
  last = next;
  const spots = next.spots;
  tellWay(spots);
  say(says, spots.note);
  toggle($("spots"), "speaks", spots.note && !doing);
  toggle(save, "busy", spots.busy);
  toggle(ask, "busy", spots.busy);
  const one = doing && spots.list.find(spot => spot.id === doing.id);
  if (doing && (doing.what === "where" ? !spots.ask : !one)) doing = null;
  const key = JSON.stringify([doing && [doing.what, doing.id], sure, doing && doing.what === "write" ? 0 : spots.list.map(({ far, ...rest }) => rest), spots.ask]);
  for (const { id, far } of spots.list) if (fars[id]) say(fars[id], far);  // in its place: a finger may be on the row
  if (key === was) return;
  was = key;
  fars = {};
  toggle($("spots"), "writing", doing && doing.what === "write");
  if (doing && doing.what === "write") {
    const written = name => { if (name.trim()) post({ do: "rename", id: doing.id, name }); back(); };
    list.replaceChildren(groupKit.writer(READY, doing.entry, written, back));
  } else if (doing && doing.what === "one") list.replaceChildren(details(one));
  else if (doing) list.replaceChildren(where(spots.ask));
  else {
    const top = list.scrollTop;
    list.replaceChildren(...spots.ask ? [touch(make("button", spots.ask.known === "taught" ? "Not made exact at the right place?" : spots.ask.known ? "Make the arrow exact here" : "Get the arrow on this planet", "spot-hint"), () => { doing = { what: "where" }; again(); })] : [], ...spots.list.map(row));
    list.scrollTop = top;
  }
}
window.showSpots = showSpots;
window.wayOf = wayOf;  // for My panel
})();

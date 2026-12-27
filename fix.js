// Get the video ID from a pasted YouTube link, or null if it isn't one
function getVideoId(text) {
  if (!URL.canParse(text.trim())) return null;

  const url = new URL(text.trim());
  const site = url.hostname.replace("www.", "").replace("m.youtube", "youtube");
  let id = null;
  if (site === "youtube.com" || site === "music.youtube.com") id = url.searchParams.get("v");
  if (site === "youtu.be") id = url.pathname.slice(1);
  return /^[\w-]{11}$/.test(id) ? id : null;
}

// Make a link that opens in a new window
function makeLink(text, address) {
  const link = document.createElement("a");
  link.textContent = text;
  link.href = address;
  link.target = "_blank";
  link.rel = "noopener";
  return link;
}

// Make one round button with its words next to it
function makeChoice(group, text) {
  const button = document.createElement("input");
  button.type = "radio";
  button.name = group;

  const label = document.createElement("label");
  label.append(button, " ", text);
  return { button, label };
}

// Show one missing song, with its options and a box to paste a link
function makeSong(song, group, choices) {
  const area = document.createElement("fieldset");
  const heading = document.createElement("legend");
  heading.textContent = `${song.title} - ${song.artist}`;
  area.append(heading, makeLink("Hear it on Spotify", `https://open.spotify.com/track/${song.id}`));

  for (const option of song.options) {
    const { button, label } = makeChoice(group, `${option.title} - ${option.artist}`);
    button.addEventListener("change", () => {
      choices[song.id] = option.video_id;
    });
    area.append(label, makeLink("Check it", `https://music.youtube.com/watch?v=${option.video_id}`));
  }

  // Songs already on my "Not on YouTube" list only need the link box
  if (!song.marked) {
    const none = makeChoice(group, "It isn't on YouTube");
    none.button.addEventListener("change", () => {
      choices[song.id] = "none";
    });
    area.append(none.label);
  }

  const { button, label } = makeChoice(group, "Use this link:");
  const linkBox = document.createElement("input");
  linkBox.type = "url";
  linkBox.placeholder = "Paste a YouTube link";
  linkBox.setAttribute("aria-label", `YouTube link for ${song.title}`);
  const note = document.createElement("p");
  note.setAttribute("role", "status");

  function useLink() {
    const id = getVideoId(linkBox.value);
    if (id) {
      choices[song.id] = id;
      note.replaceChildren(makeLink("Check your link", `https://music.youtube.com/watch?v=${id}`));
    } else {
      delete choices[song.id];
      note.textContent = linkBox.value ? "That isn't a link to a YouTube song" : "";
    }
  }

  button.addEventListener("change", useLink);
  linkBox.addEventListener("input", () => {
    button.checked = true;
    useLink();
  });

  area.append(label, linkBox, note);
  return area;
}

// Send my choices to GitHub, wait for the sync, then update the screen
async function saveFixes(box, choices, note, afterSync, preview) {
  const total = Object.keys(choices).length;
  if (total === 0) {
    note.textContent = "Choose an answer or paste a link first";
    return;
  }
  // On the Wrong songs screen, check I'm happy with the swap first
  if (preview && !confirm(preview(choices))) return;

  note.textContent = "Saving and syncing. This can take a minute or two...";
  document.body.inert = true;
  try {
    await runWorkflow("fix.yml", { choices: JSON.stringify(choices) });
    await afterSync();

    const done = document.createElement("p");
    done.className = "done";
    done.setAttribute("role", "status");
    done.textContent = `✓ All done. ${countSongs(total)} saved, and your playlists are synced.`;
    box.prepend(done);
    done.scrollIntoView({ block: "center" });
  } catch (error) {
    note.textContent = `Something went wrong. ${error.message}`;
  }
  document.body.inert = false;
}

// Fill a box on any screen with songs to fix and a save button
function showFixes(box, songs, afterSync, preview) {
  const choices = {};
  const shown = [];
  box.replaceChildren();

  for (const song of songs) {
    if (shown.includes(song.id)) continue;
    shown.push(song.id);
    box.append(makeSong(song, `${box.id}-${song.id}`, choices));
  }
  if (shown.length === 0) return;

  const button = document.createElement("button");
  button.textContent = "Save and sync";
  const note = document.createElement("p");
  note.setAttribute("role", "status");
  button.addEventListener("click", () => saveFixes(box, choices, note, afterSync, preview));
  box.append(button, note);
}

const screens = document.querySelectorAll(".screen");
const links = document.querySelectorAll("nav a");

// Show the screen named after the # in the address, and hide the rest
function showScreen() {
  let name = location.hash.slice(1) || "switches";
  if (name === "copy" && !chosen) name = "spotify";

  for (const screen of screens) {
    screen.hidden = screen.id !== name;
  }
  for (const link of links) {
    link.classList.toggle("current", link.hash === `#${name}`);
  }
  scrollTo(0, 0);
}

addEventListener("hashchange", showScreen);
showScreen();

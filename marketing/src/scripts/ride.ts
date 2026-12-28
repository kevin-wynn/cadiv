import { rides, trace } from "../data/rides";

const articles = document.querySelectorAll<HTMLElement>(".analysis .ride");
const status = document.querySelector<HTMLElement>("#current-ride")!;
let selected = 0;

document.querySelectorAll<HTMLButtonElement>("[data-step]").forEach(button => {
  button.addEventListener("click", () => {
    articles[selected].hidden = true;
    selected = (selected + Number(button.dataset.step) + rides.length) % rides.length;
    articles[selected].hidden = false;
    const { place, country, distance, ascent, time } = rides[selected];
    status.textContent = `${place}, ${country}. ${distance} kilometres, ${ascent} metres climbed, ride time ${time}.`;
  });
});

rides.forEach((ride, i) => {
  const samples = trace(ride);
  const stops = articles[i].querySelectorAll<HTMLElement>(".split");
  const element = articles[i].querySelector<HTMLElement>("[data-profile]")!;
  const input = element.querySelector("input")!;
  const readout = element.querySelector<HTMLElement>(".readout")!;

  function seek(index: number) {
    const km = index / 10;
    const { altitude, y } = samples[index];
    input.value = String(index);
    input.setAttribute("aria-valuetext", `${km} kilometres, elevation ${altitude} metres`);
    element.style.setProperty("--progress", index / (samples.length - 1) * 100 + "%");
    element.style.setProperty("--height", y + "%");
    readout.textContent = `${km.toFixed(1)} km · ${altitude} m`;
    stops.forEach((stop, n) => {
      const next = ride.stops[n + 1];
      const hidden = ride.stops[n].km > km || (next != null && km >= next.km);
      if (hidden !== stop.hidden) stop.hidden = hidden;
    });
  }
  input.hidden = false;
  input.addEventListener("input", () => seek(input.valueAsNumber));
  input.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const step = event.shiftKey ? 1 : 10;
    const delta = event.key === "ArrowRight" ? step : -step;
    seek(Math.max(0, Math.min(samples.length - 1, input.valueAsNumber + delta)));
  });
});

document.querySelectorAll<HTMLElement>(".ride-switch, .plot-hint, .place-index").forEach(el => el.hidden = false);

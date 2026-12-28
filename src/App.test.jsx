import { act } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./Result"; // deja listo el chunk que App carga con lazy

let container;
let root;
const RealDate = Date;

function setNow(instant) {
  global.Date = class extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : [instant]));
    }
  };
}

async function open(search) {
  window.history.replaceState(null, "", `/${search}`);
  await act(async () => {
    root.render(<App />);
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return container.textContent;
}

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  setNow("2027-01-01T03:00:00Z"); // medianoche del 1 de enero en Santiago
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  global.Date = RealDate;
});

const click = (element) =>
  act(async () => element.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const trigger = () => container.querySelector(".year-selector__trigger");
const options = () => [...container.querySelectorAll(".year-selector__option")];

test("sin año abre en la operación renta 2027", async () => {
  const text = await open("?income=1400000");
  expect(trigger().textContent).toBe("2027");
  expect(text).toContain("Operación Renta 2027 (considera tus ingresos del año 2026)");
  expect(text).toContain("15.25%, retención para el año 2026");
  expect(text).toContain("240.576"); // SIS de 1,79%
  expect(text).toContain("45.012.780"); // tope anual
  expect(text).toContain("2.562.000"); // retención
});

test.each([
  ["2027", "15.25%"],
  ["2026", "14.5%"],
  ["2020", "10%"],
])("respeta year=%s", async (year, retencion) => {
  const text = await open(`?income=1400000&year=${year}`);
  expect(trigger().textContent).toBe(year);
  expect(text).toContain(`Operación Renta ${year}`);
  expect(text).toContain(`${retencion}, retención para el año ${year - 1}`);
});

test.each(["2028", "2019", "abc", "2026abc"])("con year=%s usa 2027", async (year) => {
  const text = await open(`?income=1400000&year=${year}`);
  expect(trigger().textContent).toBe("2027");
  expect(text).toContain("Operación Renta 2027");
  expect(text).not.toContain("NaN");
});

test("el selector ofrece de 2027 a 2020 y recalcula al elegir otro año", async () => {
  await open("?income=1400000");
  await click(trigger());
  expect(options().map((option) => option.textContent)).toEqual([
    "2027", "2026", "2025", "2024", "2023", "2022", "2021", "2020",
  ]);
  await click(options()[1]);
  expect(container.textContent).toContain("Operación Renta 2026");
  expect(container.textContent).toContain("2.436.000"); // retención de 14,5%
});

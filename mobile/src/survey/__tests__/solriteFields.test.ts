import { allFieldIds, allSlotIds, STEPS } from "../blueprint";
import { newSurveyDoc, type SurveyDoc } from "../model";
import { sectionInstances } from "../progress";

function doc(): SurveyDoc {
  return newSurveyDoc({
    installType: "roof_mount",
    project: { solarproProjectId: "p1", solarproClientId: "c1", projectName: "Smith", clientName: "Smith" },
    inspectorName: "Tech",
    siteAddress: "1 Main St",
    now: "2026-12-02T12:00:00.000Z",
  });
}

const electrical = STEPS.find((s) => s.id === "electrical_equipment")!;
const shownFields = (d: SurveyDoc) => sectionInstances(d, electrical).flatMap((i) => i.fields.map((f) => f.id));

describe("Solrite survey fields (SE-0008 design guide)", () => {
  it("keeps every field and slot id unique", () => {
    const f = allFieldIds();
    const s = allSlotIds();
    expect(new Set(f).size).toBe(f.length);
    expect(new Set(s).size).toBe(s.length);
  });

  it("always asks the panel check and what is already on site", () => {
    const ids = shownFields(doc());
    expect(ids).toEqual(expect.arrayContaining(["panel_type_check", "existing_systems", "battery_planned"]));
    expect(ids).not.toContain("bess_location");
  });

  it("asks the sub panel make and check only when there is a sub panel", () => {
    const d = doc();
    expect(shownFields(d)).not.toContain("sub_panel_type_check");
    d.answers.sub_panel_present = true;
    expect(shownFields(d)).toEqual(expect.arrayContaining(["sub_panel_make", "sub_panel_type_check"]));
  });

  it("shows the battery location section only on a battery job, and one distance per thing nearby", () => {
    const d = doc();
    d.answers.battery_planned = true;
    let ids = shownFields(d);
    expect(ids).toEqual(expect.arrayContaining(["bess_location", "bess_direct_sun", "bess_nearby"]));
    expect(ids).not.toContain("bess_gas_in");
    d.answers.bess_nearby = ["Gas meter / regulator", "Pool / spa / hot tub"];
    ids = shownFields(d);
    expect(ids).toEqual(expect.arrayContaining(["bess_gas_in", "bess_pool_ft"]));
    expect(ids).not.toContain("bess_hvac_in");
    const slots = sectionInstances(d, electrical).flatMap((i) => i.slots.map((s) => s.id));
    expect(slots).toContain("elec_bess_location");
  });

  it("asks roof life left next to roof age", () => {
    expect(allFieldIds()).toEqual(expect.arrayContaining(["roof_age_years", "roof_life_left_years"]));
  });
});

describe("Solrite survey fields, round 2 (12-09): mounting, network run, N/G bars, backup loads", () => {
  it("asks mounting surface, N/G bars, router run and big loads only on a battery job", () => {
    const d = doc();
    expect(shownFields(d)).not.toContain("bess_mount_surface");
    d.answers.battery_planned = true;
    const ids = shownFields(d);
    expect(ids).toEqual(expect.arrayContaining(["bess_mount_surface", "ng_bar_check", "router_location", "router_to_bess_ft", "backup_big_loads"]));
    expect(ids).not.toContain("largest_motor_lra");
  });

  it("asks the largest motor's LRA and its nameplate only when a big load is picked", () => {
    const d = doc();
    d.answers.battery_planned = true;
    d.answers.backup_big_loads = ["None of these"];
    expect(shownFields(d)).not.toContain("largest_motor_lra");
    d.answers.backup_big_loads = ["Central AC / heat pump"];
    expect(shownFields(d)).toContain("largest_motor_lra");
    const slots = sectionInstances(d, electrical).flatMap((i) => i.slots);
    expect(slots.find((s) => s.id === "elec_motor_label")?.required).toBe(false);
  });
});

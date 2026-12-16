import { describe, expect, it } from "vitest";
import { canDo, timelinesOf } from "../src/can.ts";

const row = (who: string, time: string, said: string) =>
  `<div style="height: 60px"><span>${who}</span><span>${time}</span><p>${said}</p></div>`;
const copy = (...rows: string[]) =>
  `<html><body><div style="height: 300px">${rows.join("")}</div></body></html>`;

describe("lists that run in time", () => {
  it("a conversation has its newest message at the bottom", () => {
    const html = copy(
      row("Robin", "9:14 AM", "The build is red again."),
      row("Sam", "9:14 AM", "Looking at it now."),
      row("Robin", "9:21 AM", "Fixed, thanks."),
    );
    expect(timelinesOf(html)).toMatchObject([{ newest: "down" }]);
    const can = canDo(
      html,
      { fields: [], buttons: [], lines: ["Robin", "Sam"] },
      {
        kind: "card",
        w: 400,
        h: 300,
      },
    );
    expect(can.join(" ")).toContain("a conversation");
    expect(can.join(" ")).not.toContain("move");
  });

  it("a feed of the newest first has it at the top", () => {
    const html = copy(
      row("v3", "18:02", "Deployed"),
      row("v2", "17:40", "Deployed"),
      row("v1", "9:05", "Deployed"),
    );
    expect(timelinesOf(html)).toMatchObject([{ newest: "up" }]);
  });

  it("a list whose times don't say an order is no timeline", () => {
    const same = copy(row("a", "8:49", "One"), row("b", "8:49", "Two"), row("c", "8:49", "Three"));
    const none = copy(row("a", "9m", "One"), row("b", "1h", "Two"), row("c", "2h", "Three"));
    expect(timelinesOf(same)).toEqual([]);
    expect(timelinesOf(none)).toEqual([]);
  });
});

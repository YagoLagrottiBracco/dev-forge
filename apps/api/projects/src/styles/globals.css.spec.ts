import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

describe("Global Styles", () => {
  it("should have a dark lemon background color", () => {
    render(<div />);
    const body = screen.getByTagName("body");
    expect(body).toHaveStyle({ backgroundColor: "dark lemon" });
  });
});
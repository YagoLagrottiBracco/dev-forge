import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import Button from "./Button";

describe("Button component", () => {
  it("should render a button with the correct color", () => {
    render(<Button>Click me</Button>);
    const button = screen.getByRole("button");
    expect(button).toHaveStyle({ backgroundColor: expect.stringMatching(/^#[0-9a-fA-F]{6}$/) });
    expect(button).toHaveStyle({ color: expect.stringMatching(/^#[0-9a-fA-F]{6}$/) });
  });

  it("should change the button color when the prop is updated", () => {
    const { rerender } = render(<Button>Click me</Button>);
    const button = screen.getByRole("button");
    expect(button).toHaveStyle({ backgroundColor: expect.stringMatching(/^#[0-9a-fA-F]{6}$/) });
    expect(button).toHaveStyle({ color: expect.stringMatching(/^#[0-9a-fA-F]{6}$/) });

    rerender(<Button color="#333333">Click me</Button>);
    expect(button).toHaveStyle({ backgroundColor: "#333333" });
    expect(button).toHaveStyle({ color: "#333333" });
  });
});
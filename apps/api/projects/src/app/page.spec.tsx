import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import HomePage from "./page";

describe("Home Page", () => {
  it("should render the landing page", () => {
    render(<HomePage />);
    expect(screen.getByText("My To-Do List")).toBeInTheDocument();
  });

  it("should have a heading for the application name", () => {
    render(<HomePage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("My To-Do List");
  });

  it("should have a description for the application", () => {
    render(<HomePage />);
    expect(screen.getByText("A simple and efficient to-do list application.")).toBeInTheDocument();
  });

  it("should have a button to create a new task", () => {
    render(<HomePage />);
    expect(screen.getByRole("button", { name: "Create Task" })).toBeInTheDocument();
  });

  it("should have a list of tasks", () => {
    render(<HomePage />);
    expect(screen.getByRole("list")).toBeInTheDocument();
  });

  it("should have a footer with copyright information", () => {
    render(<HomePage />);
    expect(screen.getByText("© 2023 My To-Do List. All rights reserved.")).toBeInTheDocument();
  });
});
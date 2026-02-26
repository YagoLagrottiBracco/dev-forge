import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import TasksPage from "./tasks";

describe("TasksPage", () => {
  it("should render the tasks page", () => {
    render(<TasksPage />);
    expect(screen.getByText("Tasks")).toBeInTheDocument();
  });

  it("should display a list of tasks", () => {
    render(<TasksPage />);
    expect(screen.getByTestId("task-list")).toBeInTheDocument();
  });

  it("should display a form to create a new task", () => {
    render(<TasksPage />);
    expect(screen.getByTestId("task-form")).toBeInTheDocument();
  });

  it("should allow users to mark tasks as completed", () => {
    render(<TasksPage />);
    const taskCheckbox = screen.getByTestId("task-checkbox");
    expect(taskCheckbox).toBeInTheDocument();
    expect(taskCheckbox).not.toBeChecked();
    taskCheckbox.click();
    expect(taskCheckbox).toBeChecked();
  });

  it("should allow users to edit tasks", () => {
    render(<TasksPage />);
    const taskEditButton = screen.getByTestId("task-edit-button");
    expect(taskEditButton).toBeInTheDocument();
    taskEditButton.click();
    expect(screen.getByTestId("task-form")).toBeInTheDocument();
  });

  it("should allow users to delete tasks", () => {
    render(<TasksPage />);
    const taskDeleteButton = screen.getByTestId("task-delete-button");
    expect(taskDeleteButton).toBeInTheDocument();
    taskDeleteButton.click();
    expect(screen.queryByTestId("task-list")).not.toBeInTheDocument();
  });
});
import { describe, it, expect } from "vitest";
import { TasksService } from "./tasks.service";
import { PrismaService } from "../prisma/prisma.service";

describe("TasksService", () => {
  let tasksService: TasksService;
  let prismaService: PrismaService;

  beforeEach(() => {
    prismaService = new PrismaService();
    tasksService = new TasksService(prismaService);
  });

  describe("createTask", () => {
    it("should create a new task", async () => {
      const newTask = {
        title: "Test Task",
        description: "This is a test task",
        userId: "user-1",
      };

      const createdTask = await tasksService.createTask(newTask);

      expect(createdTask).toHaveProperty("id");
      expect(createdTask.title).toBe(newTask.title);
      expect(createdTask.description).toBe(newTask.description);
      expect(createdTask.userId).toBe(newTask.userId);
      expect(createdTask.completed).toBe(false);
      expect(createdTask.createdAt).toBeInstanceOf(Date);
      expect(createdTask.updatedAt).toBeInstanceOf(Date);
    });
  });

  describe("getTasks", () => {
    it("should return all tasks for a user", async () => {
      const user1Tasks = await tasksService.getTasks("user-1");
      expect(user1Tasks).toBeInstanceOf(Array);
    });

    it("should return an empty array if the user has no tasks", async () => {
      const user2Tasks = await tasksService.getTasks("user-2");
      expect(user2Tasks).toEqual([]);
    });
  });

  describe("getTaskById", () => {
    it("should return a task by its ID", async () => {
      const newTask = {
        title: "Test Task",
        description: "This is a test task",
        userId: "user-1",
      };

      const createdTask = await tasksService.createTask(newTask);
      const fetchedTask = await tasksService.getTaskById(createdTask.id);

      expect(fetchedTask).toEqual(createdTask);
    });

    it("should return null if the task is not found", async () => {
      const fetchedTask = await tasksService.getTaskById("non-existent-id");
      expect(fetchedTask).toBeNull();
    });
  });

  describe("updateTask", () => {
    it("should update an existing task", async () => {
      const newTask = {
        title: "Test Task",
        description: "This is a test task",
        userId: "user-1",
      };

      const createdTask = await tasksService.createTask(newTask);

      const updatedTask = await tasksService.updateTask(createdTask.id, {
        title: "Updated Task",
        description: "This is an updated task",
        completed: true,
      });

      expect(updatedTask.id).toBe(createdTask.id);
      expect(updatedTask.title).toBe("Updated Task");
      expect(updatedTask.description).toBe("This is an updated task");
      expect(updatedTask.completed).toBe(true);
      expect(updatedTask.updatedAt).toBeInstanceOf(Date);
    });

    it("should return null if the task is not found", async () => {
      const updatedTask = await tasksService.updateTask("non-existent-id", {
        title: "Updated Task",
      });
      expect(updatedTask).toBeNull();
    });
  });

  describe("deleteTask", () => {
    it("should delete a task", async () => {
      const newTask = {
        title: "Test Task",
        description: "This is a test task",
        userId: "user-1",
      };

      const createdTask = await tasksService.createTask(newTask);
      const deletedTask = await tasksService.deleteTask(createdTask.id);

      expect(deletedTask.id).toBe(createdTask.id);

      const fetchedTask = await tasksService.getTaskById(createdTask.id);
      expect(fetchedTask).toBeNull();
    });

    it("should return null if the task is not found", async () => {
      const deletedTask = await tasksService.deleteTask("non-existent-id");
      expect(deletedTask).toBeNull();
    });
  });
});
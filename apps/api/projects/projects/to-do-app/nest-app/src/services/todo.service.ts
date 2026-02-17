import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Document } from 'mongoose';
import { Todo } from './todo.schema';

@Injectable()
export class TodoService {
  constructor(@InjectModel('Todo') private readonly todoModel: Model<Todo>) {}

  async create(todo: Todo): Promise<Todo> {
    const existingTodo = await this.todoModel.findOne({ title: todo.title });
    if (existingTodo) {
      throw new Error(`Todo with title ${todo.title} already exists`);
    }
    return await this.todoModel.create(todo);
  }

  async findAll(): Promise<Todo[]> {
    return await this.todoModel.find().exec();
  }

  async findOne(id: string): Promise<Todo | null> {
    return await this.todoModel.findById(id).exec();
  }

  async update(id: string, todo: Todo): Promise<Todo | null> {
    const existingTodo = await this.findOne(id);
    if (!existingTodo) {
      throw new Error(`Todo with id ${id} does not exist`);
    }
    return await this.todoModel.updateOne({ _id: id }, { $set: todo }).exec();
  }

  async remove(id: string): Promise<void> {
    await this.todoModel.findByIdAndRemove(id).exec();
  }
}

// todo.schema.ts
import { Document, Schema } from 'mongoose';

export const TodoSchema = new Schema({
  title: String,
  description: String,
});

export interface Todo extends Document {
  title: string;
  description: string;
}
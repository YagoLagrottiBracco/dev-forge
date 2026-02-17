import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Todo } from './todo.schema';

@Injectable()
export class TodoService {
  constructor(@InjectModel('Todo') private readonly todoModel: Model<Todo>) {}

  async create(todo: Todo): Promise<Todo> {
    const newTodo = await this.todoModel.create(todo);
    return newTodo;
  }

  async findAll(): Promise<Todo[]> {
    return await this.todoModel.find().exec();
  }

  async findOne(id: string): Promise<Todo | null> {
    return await this.todoModel.findById(id).exec();
  }

  async update(id: string, todo: Todo): Promise<Todo | null> {
    const updatedTodo = await this.todoModel.findByIdAndUpdate(id, todo, { new: true });
    return updatedTodo;
  }

  async remove(id: string): Promise<void> {
    await this.todoModel.findByIdAndRemove(id);
  }
}

import { Injectable } from '@nestjs/common';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { TodoService } from './todo.service';

@Injectable()
export class TodoMicroservice {
  constructor(private readonly todoService: TodoService) {}

  async onModuleInit() {
    const options = new MicroserviceOptions()
      .setTransport(Transport.GRPC)
      .setOptions({
        package: 'todo',
        protoPath: 'proto/todo.proto',
        options: { loadBalancing: 'roundRobin' },
      });

    this.microservice.create(options).then(() => {
      console.log('Todo microservice started');
    });
  }

  async handleTodoMessage(message: any) {
    switch (message.type) {
      case 'CREATE_TODO':
        return this.todoService.create(message.data);
      case 'GET_ALL_TODOS':
        return this.todoService.findAll();
      case 'GET_TODO_BY_ID':
        return this.todoService.findOne(message.data.id);
      case 'UPDATE_TODO':
        return this.todoService.update(message.data.id, message.data);
      case 'REMOVE_TODO':
        return this.todoService.remove(message.data.id);
      default:
        throw new Error(`Unknown message type: ${message.type}`);
    }
  }
}

import { Module } from '@nestjs/common';
import { TodoMicroservice } from './todo.microservice';

@Module({
  imports: [TodoMicroservice],
})
export class TodoModule {}
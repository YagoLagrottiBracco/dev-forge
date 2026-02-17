import { Module } from '@nestjs/common';
import { TodoService } from './todo.service';
import { TodoController } from './todo.controller';
import { TodoModule } from './todo.module';
import { MicroserviceModule } from '@nestjs/microservices';

@Module({
  imports: [
    TodoModule,
    MicroserviceModule.forRoot([
      {
        name: 'todo',
        transport: 'grpc',
        options: {
          url: 'mongodb+srv://user:password@cluster0-shard-00-00-7zg3y.mongodb.net/todo-list?retryWrites=true&w=majority',
        },
      },
    ]),
  ],
  controllers: [TodoController],
  providers: [TodoService],
})
export class TodoMicroserviceModule {}
import { Module } from '@nestjs/common';
import { TodoService } from './todo.service';
import { TodoController } from './todo.controller';
import { TodoModule } from './todo.module';
import { MicroserviceModule } from '@nestjs/microservices';

@Module({
  imports: [
    TodoModule,
    MicroserviceModule.forRoot([
      {
        name: 'todo',
        transport: 'grpc',
        options: {
          url: 'mongodb+srv://user:password@cluster0-shard-00-00-7zg3y.mongodb.net/todo-list?retryWrites=true&w=majority',
        },
      },
    ]),
  ],
  controllers: [TodoController],
  providers: [TodoService],
})
export class TodoMicroserviceModule {}
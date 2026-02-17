import { Module } from '@nestjs/common';
import { TodoService } from './todo.service';
import { TodoController } from './todo.controller';
import { TodoModule } from './todo.module';
import { GrpcServer } from '@nestjs/microservices';
import { ShardManager } from '@sharded-graphql/shard-manager';

@Module({
  imports: [
    TodoModule,
    GrpcServer.registerMicroservice({
      name: 'todo',
      transport: GrpcTransport.TCP,
    }),
  ],
})
export class TodoMicroserviceModule {}

import { Module } from '@nestjs/common';
import { TodoService } from './todo.service';
import { TodoController } from './todo.controller';
import { TodoModule } from './todo.module';

@Module({
  imports: [TodoModule],
  controllers: [TodoController],
  providers: [TodoService],
})
export class TodoModule {}

import { Module } from '@nestjs/common';
import { TodoService } from './todo.service';
import { TodoController } from './todo.controller';
import { TodoModule } from './todo.module';

const todoMicroservice = {
  name: 'todo',
  transport: GrpcTransport.TCP,
};

export const todoGrpcConfig = {
  transport: GrpcTransport.TCP,
  options: {
    shardedManager: new ShardManager(),
  },
};
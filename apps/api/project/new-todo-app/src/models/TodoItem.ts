import { v4 as uuidv4 } from 'uuid';

export interface TodoItem {
  id: string;
  title: string;
  completed: boolean;
}

export class TodoItemModel implements TodoItem {
  public id: string;
  public title: string;
  public completed: boolean;

  constructor(id?: string, title?: string, completed?: boolean) {
    this.id = id || uuidv4();
    this.title = title || '';
    this.completed = completed || false;
  }
}

export const todoItemModelFactory = (id?: string, title?: string, completed?: boolean): TodoItem => new TodoItemModel(id, title, completed);
export default todoItemModelFactory;
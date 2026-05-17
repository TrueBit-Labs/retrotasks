export class Project {
  id: string;
  text: string;
  color: string | null;
  parentId: string | null;
  order: number;

  constructor(data: {
    id: string;
    text: string;
    color: string | null;
    parentId: string | null;
    order: number;
  }) {
    this.id = data.id;
    this.text = data.text;
    this.color = data.color;
    this.parentId = data.parentId;
    this.order = data.order;
  }

  static fromJSON(json: Record<string, any>): Project {
    return new Project({
      id: json.id,
      text: json.text,
      color: json.color || null,
      parentId: json.parentId || null,
      order: json.order || 0,
    });
  }

  toJSON() {
    return {
      id: this.id,
      text: this.text,
      color: this.color,
      parentId: this.parentId,
      order: this.order,
    };
  }
}

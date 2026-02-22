export abstract class BaseSkill {
  abstract name: string;
  abstract requiredAuth: string[];

  abstract execute(
    action: string,
    inputs: Record<string, any>,
    auth: Record<string, any>,
  ): Promise<Record<string, any>>;

  validateAuth(auth: Record<string, any>): void {
    for (const key of this.requiredAuth) {
      if (!auth[key]) {
        throw new Error(`Missing auth: ${key}. Run: rune auth ${this.name}`);
      }
    }
  }
}

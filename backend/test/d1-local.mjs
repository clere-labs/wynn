import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";

// Minimal D1-compatible adapter for tests only, backed by real SQLite.
export class LocalD1 {
  constructor(file=":memory:") {
    this.db=new DatabaseSync(file);
    for (const file of ["0001_init.sql","0002_minecraft.sql"]) {
      this.db.exec(readFileSync(new URL("../migrations/"+file,import.meta.url),"utf8"));
    }
  }
  prepare(sql) { return new Statement(this.db,sql); }
  async batch(statements) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const results=statements.map(s=>s.execute());
      this.db.exec("COMMIT");return results;
    } catch(error) {this.db.exec("ROLLBACK");throw error;}
  }
}
class Statement {
  constructor(db,sql,args=[]){this.db=db;this.sql=sql;this.args=args;}
  bind(...args){return new Statement(this.db,this.sql,args)}
  execute(){
    const stmt=this.db.prepare(this.sql);
    if(/^\s*SELECT\b/i.test(this.sql)||/\bRETURNING\b/i.test(this.sql)) return {results:stmt.all(...this.args),meta:{changes:0}};
    const result=stmt.run(...this.args);return {results:[],meta:{changes:Number(result.changes)}};
  }
  async first(){return this.execute().results[0]??null}
  async all(){return this.execute()}
  async run(){return this.execute()}
}

// Job 580, F5: which jobs the federal age rule leaves out. A wrong "allowed" is the worst mistake here, so look-alikes come first.
import { describe, expect, test } from "vitest";
import { youngJob } from "@/lib/hybrid/youngJobs";
import type { Task } from "@/lib/schema";

const job = (story: string, other_tasks: string[] = [], tasks: Task[] = []) => youngJob({ tasks, other_tasks }, story);

describe("look-alikes and second jobs are never called allowed", () => {
  test.each([
    "I'm 13 and I work at Starbucks", "I babysit and I also work at Subway", "I babysit at a daycare", "I babysit on weekends and stock shelves at the mall",
    "I used to babysit. Now I wash cars at a garage", "I never babysit, I bus tables", "I'm not babysitting, I work for a landscaper",
    "I work at my mom's boss's store", "I work at my dad's friend's restaurant", "I work at my grandma's store", "My mom's store manager friend hired me at a cafe",
    "I act as a cashier in the store", "I'm acting manager in a shop", "I work at a movie theater", "I sell popcorn in a theater",
    "I sell newspapers on the corner", "I deliver pizza", "I deliver papers and work at a deli", "I deliver flyers for a pizza place",
    "I work at a farmers market", "I work at the farm stand store", "I work at a farm-to-table restaurant", "I work at my parents' factory", "I do roofing for my dad's company",
    "I have a job", "I'm 13", "", "I'm 12 and I work in a kitchen", "I help my mom", "My mom's a nurse and I work at a store",
    "Trabajo en una tienda", "Cuido niños en una guardería", "Cuido niños y trabajo en un restaurante", "No cuido niños, trabajo en una pizzería",
    "Trabajo en la tienda de la amiga de mi mamá", "Trabajo en el restaurante de mi tío", "Vendo periódicos en una tienda", "Trabajo en McDonald's",
  ])("%s", (story) => expect(job(story)).toBeNull());
  test("an extra chore next to babysitting, papers or acting may be another job", () => {
    expect(job("I babysit", ["babysitting", "washing dishes"])).toBeNull();
    expect(job("I babysit", ["babysitting"], ["cashier"])).toBeNull();
    expect(job("I deliver newspapers", [], ["driving"])).toBeNull();
  });
});

describe("the jobs the rule leaves out", () => {
  test.each([
    ["I babysit two kids for a family on my street", "babysitting"], ["I babysat for my aunt last night", "babysitting"], ["I'm a babysitter in the evenings", "babysitting"],
    ["I babysit at my neighbor's house from 5 to 9", "babysitting"], ["I deliver the newspaper before school", "newspapers"], ["I do a newspaper route in my neighborhood", "newspapers"],
    ["I'm acting in a movie this summer", "acting"], ["I performed in a musical", "acting"],
    ["I work at my parents' restaurant", "parents"], ["I help out at my dad’s auto shop on Saturdays", "parents"], ["I stock shelves in my mom's store", "parents"],
    ["Cuido a los niños de mi vecina", "babysitting"], ["Trabajo en el restaurante de mis papás", "parents"], ["Ayudo en el taller de mi papá", "parents"],
    ["Actúo en una película", "acting"], ["Reparto periódicos los domingos", "newspapers"],
  ])("%s → %s", (story, want) => expect(job(story)).toBe(want));
  test("chores at the parents' business don't change it", () => {
    expect(job("I wash dishes at my parents' restaurant", ["washing dishes"])).toBe("parents");
    expect(job("I run the register at my mom's store", [], ["cashier"])).toBe("parents");
  });
  test.each(["I work on a farm", "I pick strawberries in the summer", "I'm 13 and I work on my uncle's farm", "Trabajo en un rancho", "Cosecho fresas los sábados"])("farm: %s", (s) => expect(job(s)).toBe("farm"));
});

import 'dotenv/config';
import { connectDB, disconnectDB } from '../config/database';
import { Question } from '../models/Question';

/**
 * Repairs older one-way/partial relatedQuestionIds links.
 * Existing links define the groups; this script does not infer new similarity.
 */
async function main() {
  await connectDB();
  try {
    const questions = await Question.find({ relatedQuestionIds: { $exists: true, $ne: [] } })
      .select('_id relatedQuestionIds')
      .lean();
    const graph = new Map<string, Set<string>>();
    for (const question of questions) {
      const id = String(question._id);
      if (!graph.has(id)) graph.set(id, new Set());
      for (const relatedId of question.relatedQuestionIds || []) {
        const related = String(relatedId);
        graph.get(id)!.add(related);
        if (!graph.has(related)) graph.set(related, new Set());
        graph.get(related)!.add(id);
      }
    }

    const visited = new Set<string>();
    let groups = 0;
    let updated = 0;
    for (const start of graph.keys()) {
      if (visited.has(start)) continue;
      const component: string[] = [];
      const queue = [start];
      visited.add(start);
      while (queue.length) {
        const current = queue.shift()!;
        component.push(current);
        for (const related of graph.get(current) || []) {
          if (!visited.has(related)) {
            visited.add(related);
            queue.push(related);
          }
        }
      }
      if (component.length < 2) continue;
      groups += 1;
      for (const id of component) {
        const relatedQuestionIds = component.filter((otherId) => otherId !== id);
        const result = await Question.updateOne({ _id: id }, { $set: { relatedQuestionIds } });
        updated += result.modifiedCount;
      }
      console.log(JSON.stringify({ groupSize: component.length, questionIds: component }));
    }

    console.log(JSON.stringify({ groups, updated }, null, 2));
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });

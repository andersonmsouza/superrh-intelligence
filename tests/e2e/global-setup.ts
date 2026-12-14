import { existsSync } from "node:fs";

import { removeE2eCandidates, removeE2eInbound, removeE2eJobs, removeE2eStages } from "./dados";

/** Os testes dependem dos dados fictícios de demonstração. Limpa sobras de execuções anteriores. */
export default async function globalSetup() {
  if (!existsSync(".env.demo.local")) {
    throw new Error(
      "Faltam os usuários fictícios de demonstração. Rode `npm run demo:criar` (cria no superrh-dev) e tente de novo.",
    );
  }
  await removeE2eJobs();
  await removeE2eStages();
  await removeE2eCandidates();
  await removeE2eInbound();
  return async () => {
    await removeE2eJobs();
    await removeE2eStages();
    await removeE2eCandidates();
    await removeE2eInbound();
  };
}

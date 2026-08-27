#!/usr/bin/env node
require("dotenv").config();

const {
  DEFAULT_DATASET_PATH,
  DEFAULT_INDEX_PATH,
  trainKnowledgeIndex
} = require("../services/localAiKnowledge");

const parseArgs = (argv) => {
  const options = {
    dataset: process.env.LOCAL_AI_DATASET_PATH || DEFAULT_DATASET_PATH,
    index: process.env.LOCAL_AI_INDEX_PATH || DEFAULT_INDEX_PATH
  };

  for (const arg of argv) {
    if (arg.startsWith("--dataset=")) {
      options.dataset = arg.slice("--dataset=".length).trim();
      continue;
    }
    if (arg.startsWith("--index=")) {
      options.index = arg.slice("--index=".length).trim();
    }
  }
  return options;
};

const main = () => {
  const options = parseArgs(process.argv.slice(2));
  const result = trainKnowledgeIndex({
    datasetPath: options.dataset,
    indexPath: options.index
  });

  // eslint-disable-next-line no-console
  console.log("Local assistant training complete.");
  // eslint-disable-next-line no-console
  console.log(`Dataset: ${result.datasetPath}`);
  // eslint-disable-next-line no-console
  console.log(`Index:   ${result.indexPath}`);
  // eslint-disable-next-line no-console
  console.log(`Records: ${result.records}`);
  // eslint-disable-next-line no-console
  console.log(`Vocab:   ${result.vocabularySize}`);
  // eslint-disable-next-line no-console
  console.log(`Time:    ${result.generatedAt}`);
};

try {
  main();
} catch (error) {
  // eslint-disable-next-line no-console
  console.error("Local assistant training failed:", error.message);
  process.exit(1);
}


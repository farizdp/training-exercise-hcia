/**
 * data.js — Loads and caches the question bank and domain list.
 * Provides a DOMAIN_MAP to normalise question-bank domain strings to the
 * canonical keys used in data/domains.json.
 */

const QUESTION_BANK_URL = './hcia_ai_question_bank_with_explanations.json';
const DOMAINS_URL = './data/domains.json';

let _questions = null;
let _domains   = null;

/**
 * Maps question-bank `domain` strings → canonical domain key (from domains.json).
 * Two canonical domains (atlas, smart-devices) have no questions yet; they are
 * kept in domains.json for weighting purposes and degrade gracefully.
 */
export const DOMAIN_MAP = {
  'AI Overview':                                          'ai-overview',
  'AI Technologies':                                      'ai-overview',
  'Huawei AI Solutions':                                  'ai-overview',
  'Machine Learning Overview':                            'machine-learning',
  'Deep Learning Overview':                               'deep-learning',
  'Foundation Models':                                    'deep-learning',
  'Mainstream AI Development Frameworks':                 'frameworks',
  'AI Application Development Process':                   'frameworks',
  'Huawei AI Development Framework MindSpore':            'mindspore',
  'Huawei Cloud Enterprise Intelligence Application Platform': 'cloud-ei',
  'Comprehensive AI Experiment':                          'experiment',
};

/** Fetch and cache both data files. Call once at app startup. */
export async function loadData() {
  const [bankRes, domainsRes] = await Promise.all([
    fetch(QUESTION_BANK_URL),
    fetch(DOMAINS_URL),
  ]);
  if (!bankRes.ok)    throw new Error(`Failed to load question bank: ${bankRes.status}`);
  if (!domainsRes.ok) throw new Error(`Failed to load domains: ${domainsRes.status}`);

  const bankJson = await bankRes.json();
  _questions = bankJson.questions;
  _domains   = await domainsRes.json();
}

/** Returns the full array of question objects. */
export function getQuestions() {
  if (!_questions) throw new Error('Data not loaded. Call loadData() first.');
  return _questions;
}

/** Returns the array of domain descriptor objects from domains.json. */
export function getDomains() {
  if (!_domains) throw new Error('Data not loaded. Call loadData() first.');
  return _domains;
}

/** Returns questions belonging to a specific canonical domain key. */
export function getQuestionsByDomain(domainKey) {
  return getQuestions().filter(q => DOMAIN_MAP[q.domain] === domainKey);
}

/** Returns a domain descriptor object by its key. */
export function getDomainByKey(key) {
  return getDomains().find(d => d.key === key) ?? null;
}

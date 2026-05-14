/**
 * Utility functions for formatting report data
 */

/**
 * Formats a list of subject marks into a vertical string for display
 * @param {Array} subjects - Array of { name, mark } objects
 * @returns {string} - Vertical formatted string or "NA"
 */
export const formatSubjectMarks = (subjects = []) => {
  const valid = subjects.filter(s => s && s.name && (s.mark !== null && s.mark !== undefined));
  if (valid.length === 0) return "NA";
  return valid.map(s => `${s.name} - ${s.mark}`).join('\n');
};

/**
 * Standardizes "NA" display for null/undefined values
 */
export const formatNA = (val) => {
  if (val === null || val === undefined || val === '') return "NA";
  return val;
};

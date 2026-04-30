import { Department, SubDepartment } from '../types';

// Hierarchy: each main department with its sub-departments
export const SUB_DEPARTMENTS: Record<Department, SubDepartment[]> = {
  'OFFICE OF THE SCHOOLS DIVISION SUPERINTENDENT': [
    'ADMIN UNIT',
    'SCHOOLS DIVISION SUPERINTENDENT',
    'PERSONEL',
    'CASH',
    'GENERAL SERVICES',
    'PROPERTY & SUPPLY',
    'RECORDS',
    'LEGAL',
    'ICT',
    'ACCOUNTING & BUDGET'
  ],
  'CURRICULUM IMPLEMENTATION DIVISION': [
    'INSTRUCTIONAL MANAGEMENT',
    'LEARNING RESOURCE MANAGEMENT',
    'DISTRICT RESOURCE MANAGEMENT'
  ],
  'SCHOOL GOVERNANCE & OPERATIONS DIVISION': [
    'PLANNING AND RESEARCH',
    'SCHOOL MANAGEMENT MONITORING & EVALUATION',
    'HUMAN RESOURCE DEVELOPMENT',
    'SOCIAL MOBILIZATION & NETWORKING',
    'EDUCATION FACILITIES',
    'SCHOOL HEALTH'
  ],
  'ICTO UNIT': []   // ✅ added so TS is happy
};


// Flattened lookup for normalization
export const SUB_TO_MAIN: Record<SubDepartment, Department> = Object.entries(SUB_DEPARTMENTS)
  .reduce((acc, [main, subs]) => {
    subs.forEach(sub => {
      acc[sub] = main as Department;
    });
    return acc;
  }, {} as Record<SubDepartment, Department>);

// Normalize any department or sub-department string to its main department
export function resolveDept(dept: string): Department {
  const norm = dept.trim().toUpperCase();
  // Match against sub-departments (case-insensitive)
  const found = Object.keys(SUB_TO_MAIN).find(
    sub => sub.toUpperCase() === norm
  );
  if (found) {
    return SUB_TO_MAIN[found as SubDepartment];
  }
  // Otherwise assume it's already a main department
  return dept as Department;
}

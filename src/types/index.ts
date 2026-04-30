import { Timestamp, FieldValue } from "firebase/firestore";

// Only the 3 main departments
export type Department =
  | 'OFFICE OF THE SCHOOLS DIVISION SUPERINTENDENT'
  | 'CURRICULUM IMPLEMENTATION DIVISION'
  | 'SCHOOL GOVERNANCE & OPERATIONS DIVISION'
  | 'ICTO UNIT';   // ✅ add this

// All sub-departments
export type SubDepartment =
  | 'ADMIN UNIT'
  | 'ICTO UNIT'
  | 'CASH'
  | 'GENERAL SERVICES'
  | 'PROPERTY & SUPPLY'
  | 'RECORDS'
  | 'LEGAL'
  | 'ICT'
  | 'ACCOUNTING & BUDGET'
  | 'INSTRUCTIONAL MANAGEMENT'
  | 'LEARNING RESOURCE MANAGEMENT'
  | 'DISTRICT RESOURCE MANAGEMENT'
  | 'PLANNING AND RESEARCH'
  | 'SCHOOL MANAGEMENT MONITORING & EVALUATION'
  | 'HUMAN RESOURCE DEVELOPMENT'
  | 'SOCIAL MOBILIZATION & NETWORKING'
  | 'EDUCATION FACILITIES'
  | 'SCHOOL HEALTH'
  | 'SCHOOLS DIVISION SUPERINTENDENT'
  | 'PERSONEL';

export type PriorityStatus = 'Regular' | 'Priority';
export type TicketStatus = 'Waiting' | 'In Progress' | 'Completed' | 'Cancelled' | 'Deleted';

export type Ticket = {
  docId: string;
  id: string;
  ticketNumber: number;
  department: Department;          // always normalized to one of the 3
  subDepartment?: SubDepartment | null; // optional, specific unit
  visitorName: string;
  visitorId: string;
  purpose: string;
  priorityStatus: PriorityStatus;
  status: TicketStatus;
  createdAt: Timestamp ;  
  servedAt?: Timestamp ;
  completedAt?: Timestamp ;
  cancelledAt?: Timestamp ;
  deletedAt?: Timestamp | null;
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

import { createCrudService } from './createCrudService';
import type { EmployeeDeduction } from './entities';

const employeeDeductionService = createCrudService<EmployeeDeduction>('/employeeDeduction');

export default employeeDeductionService;
export { employeeDeductionService };

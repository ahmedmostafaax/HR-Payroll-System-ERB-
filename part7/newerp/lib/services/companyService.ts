import { createCrudService } from './createCrudService';
import type { Company } from './entities';

const companyService = createCrudService<Company>('/company');

export default companyService;
export { companyService };

import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { InvoiceStatus } from '../../generated/prisma/client';

export enum InvoiceSort {
  NEWEST = 'newest',
  OLDEST = 'oldest',
  TOTAL_ASC = 'total_asc',
  TOTAL_DESC = 'total_desc',
}

export class QueryInvoicesDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsEnum(InvoiceStatus)
  status?: InvoiceStatus;

  @IsOptional()
  @IsUUID()
  customerId?: string;

  @IsOptional()
  @IsEnum(InvoiceSort)
  sort: InvoiceSort = InvoiceSort.NEWEST;
}

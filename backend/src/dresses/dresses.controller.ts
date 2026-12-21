import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  Query,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';
import { join } from 'path';
import type { Request } from 'express';

import { DressesService } from './dresses.service';
import { CreateDressDto } from './dto/create-dress.dto';
import { UpdateDressDto } from './dto/update-dress.dto';

const uploadDirectory = join(__dirname, '..', '..', 'uploads');
const imageExtensions: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

@Controller('dresses')
export class DressesController {
  constructor(private readonly dressesService: DressesService) {}

  @Post('upload-image')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: diskStorage({
        destination: (_request, _file, callback) => {
          mkdirSync(uploadDirectory, { recursive: true });
          callback(null, uploadDirectory);
        },
        filename: (_request, file, callback) => {
          callback(null, `${randomUUID()}${imageExtensions[file.mimetype]}`);
        },
      }),
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_request, file, callback) => {
        if (!imageExtensions[file.mimetype]) {
          callback(
            new BadRequestException('Only JPEG, PNG, or WebP images are allowed'),
            false,
          );
          return;
        }
        callback(null, true);
      },
    }),
  )
  uploadImage(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Req() request: Request,
  ) {
    if (!file) {
      throw new BadRequestException('An image file is required');
    }

    const host = request.get('host');
    if (!host) {
      throw new BadRequestException('Unable to determine the API host');
    }

    return {
      imageUrl: `${request.protocol}://${host}/uploads/${file.filename}`,
    };
  }

  @Post()
  create(@Body() dto: CreateDressDto) {
    return this.dressesService.create(dto);
  }

  @Get()
  findAll(@Query() query: any) {
    return this.dressesService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.dressesService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateDressDto,
  ) {
    return this.dressesService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.dressesService.remove(id);
  }
}
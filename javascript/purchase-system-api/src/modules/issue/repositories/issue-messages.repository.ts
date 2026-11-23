import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import type { Sql } from '@shared/types/sql.types.js';
import type { IssueMessageKind } from '../entities/issue.entity.js';

@Injectable()
export class IssueMessagesRepository {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async add(
    tx: Sql,
    issueId: string,
    kind: IssueMessageKind,
    body: string,
    authorId: string,
    resolved: boolean | null = null,
  ): Promise<string> {
    const rows = await tx.query<{ id: string }[]>(
      `INSERT INTO issue_messages (issue_id, kind, body, resolved, author_id)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [issueId, kind, body, resolved, authorId],
    );
    return rows[0].id;
  }

  async addAttachments(
    tx: Sql,
    issueId: string,
    messageId: string | null,
    fileIds: string[],
    uploadedBy: string,
  ): Promise<void> {
    if (fileIds.length === 0) return;
    await tx.query(
      `INSERT INTO issue_attachments (issue_id, message_id, file_id, uploaded_by)
       SELECT $1, $2, f, $4 FROM unnest($3::uuid[]) f`,
      [issueId, messageId, fileIds, uploadedBy],
    );
  }
}

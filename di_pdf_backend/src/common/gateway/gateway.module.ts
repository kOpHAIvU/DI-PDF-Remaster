import { Module } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel, MongooseModule } from '@nestjs/mongoose';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { Model, Types } from 'mongoose';
import { Server, Socket } from 'socket.io';

import { ANNOTATIONS_CHANGED_EVENT, HISTORY_CHANGED_EVENT } from '@/module/annotations/annotations.constants';
import { AnnotationsChangedEvent } from '@/module/annotations/annotations.types';
import { resolveFileAccess } from '@/module/pdf-files/file-access';
import { PdfFile, PdfFileSchema } from '@/module/pdf-files/schemas/pdf-file.schema';

import { FILE_TRASHED_EVENT, userRoom } from './gateway.constants';
import { ClientData, JoinPayload } from './gateway.types';

/**
 * Live annotation sync. Same rules as opening the file over HTTP: you can only join a file you could open. Clients
 * only listen: saved changes are sent by the server (`emitAnnotationsChanged`), so permissions are the HTTP route's. The JWT comes from the socket handshake (`auth.token`);
 * without one the client is treated as signed out (a share-link `Guest` at most).
 */
@WebSocketGateway({
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
})
export class PdfCollabGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(
    @InjectModel(PdfFile.name) private readonly pdfFileModel: Model<PdfFile>,
    private readonly jwtService: JwtService,
  ) {}

  handleConnection(client: Socket) {
    const data: ClientData = { rooms: {} };
    const token: unknown = client.handshake.auth?.token;
    if (typeof token === 'string' && token) {
      try {
        data.userId = this.jwtService.verify<{ sub: string }>(token).sub;
      } catch {
        // Expired or invalid token: continue as signed out, like the public HTTP routes do.
      }
    }
    client.data = data;
    // Personal room for notifications (docs/notifications-and-email.md, R3).
    if (data.userId) void client.join(userRoom(data.userId));
  }

  private async resolveAccess(pdfId: string, userId: string | undefined, shared: string | null) {
    const file = await this.pdfFileModel.findById(pdfId);
    if (!file || file.trashedAt) throw new WsException('File id not found');
    return resolveFileAccess(file, userId, shared).access;
  }

  handleDisconnect(client: Socket) {
    console.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('joinPdfRoom')
  async handleJoinRoom(@MessageBody() payload: JoinPayload, @ConnectedSocket() client: Socket) {
    const { pdfId, shared } = typeof payload === 'string' ? { pdfId: payload, shared: null } : (payload ?? {});
    if (typeof pdfId !== 'string' || !Types.ObjectId.isValid(pdfId)) throw new WsException('File id not found');

    const data = client.data as ClientData;
    const access = await this.resolveAccess(pdfId, data.userId, shared ?? null);
    if (!access) throw new WsException('You have no permission');

    data.rooms[pdfId] = { access, shared: shared ?? null };
    await client.join(pdfId);
  }

  /**
   * Tells a file's room that annotations were saved. Sent by the server after `PUT /annotations/:pdfId/batch`, so
   * collaborators only ever see saved changes; the editor's own socket (`by`) is left out.
   */
  emitAnnotationsChanged(event: AnnotationsChangedEvent) {
    const room = this.server.to(event.pdfId);
    (event.by ? room.except(event.by) : room).emit(ANNOTATIONS_CHANGED_EVENT, event);
  }

  /** Tells a file's room its annotation history grew (a save or a restore), so an open History tab reloads. */
  emitHistoryChanged(pdfId: string) {
    this.server?.to(pdfId).emit(HISTORY_CHANGED_EVENT, { pdfId });
  }

  /** Sends an event to every signed-in socket of one person (all their tabs and devices). */
  emitToUser(userId: string, event: string, payload: unknown) {
    this.server?.to(userRoom(userId)).emit(event, payload);
  }

  /** Whether any socket of this person has the file open (joined its room): "don't email me about a file I have open". */
  async isViewingFile(userId: string, fileId: string) {
    if (!this.server) return false;
    const sockets = await this.server.in(userRoom(userId)).fetchSockets();
    return sockets.some((socket) => socket.rooms.has(fileId));
  }

  /** Tells everyone who has the file open that its owner moved it to Trash, instead of a silent 404 on their next save. */
  emitFileTrashed(pdfId: string) {
    this.server?.to(pdfId).emit(FILE_TRASHED_EVENT, { pdfId });
  }
}

@Module({
  imports: [MongooseModule.forFeature([{ name: PdfFile.name, schema: PdfFileSchema }])],
  providers: [PdfCollabGateway],
  exports: [PdfCollabGateway],
})
export class GateWayModule {}

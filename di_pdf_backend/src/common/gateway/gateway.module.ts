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

import { canEditFile, resolveFileAccess } from '@/module/pdf-files/file-access';
import { PdfFile, PdfFileSchema } from '@/module/pdf-files/schemas/pdf-file.schema';

import { ROLE_RECHECK_MS } from './gateway.constants';
import { ClientData, JoinPayload } from './gateway.types';

/**
 * Live annotation sync. Same rules as opening the file over HTTP: you can only join a file you could open,
 * and only Owner/Edit can broadcast changes. The JWT comes from the socket handshake (`auth.token`);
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
  }

  private async resolveAccess(pdfId: string, userId: string | undefined, shared: string | null) {
    const file = await this.pdfFileModel.findById(pdfId);
    if (!file) throw new WsException('File id not found');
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

    data.rooms[pdfId] = { access, shared: shared ?? null, checkedAt: Date.now() };
    await client.join(pdfId);
  }

  @SubscribeMessage('msgToServer')
  async handleMessage(
    @MessageBody() data: { pdfId: string; message: string },
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    const clientData = client.data as ClientData;
    const room = clientData.rooms[data?.pdfId];
    if (!room) throw new WsException('You have no permission');

    // The role was checked on join; check it again if it's old, so revoked or downgraded users are cut off.
    if (Date.now() - room.checkedAt > ROLE_RECHECK_MS) {
      const access = await this.resolveAccess(data.pdfId, clientData.userId, room.shared);
      if (!access) {
        delete clientData.rooms[data.pdfId];
        await client.leave(data.pdfId);
        throw new WsException('You have no permission');
      }
      room.access = access;
      room.checkedAt = Date.now();
    }
    if (!canEditFile(room.access)) throw new WsException('You have no permission');

    client.to(data.pdfId).emit('msgToClient', {
      sender: client.id,
      message: data.message,
    });
  }
}

@Module({
  imports: [MongooseModule.forFeature([{ name: PdfFile.name, schema: PdfFileSchema }])],
  providers: [PdfCollabGateway],
})
export class GateWayModule {}

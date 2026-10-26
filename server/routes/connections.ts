import { Router, type Response } from "express";
import { AppDataSource } from "../data-source";
import { AlumniConnection, ConnectionStatus } from "../entities/AlumniConnection";
import { AlumniProfile } from "../entities/AlumniProfile";
import { User, UserRole } from "../entities/User";
import { authenticate, type AuthenticatedRequest } from "../middleware/auth";

const router = Router();

router.get(
  "/",
  authenticate(["alumni"]),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const connections = await AppDataSource.getRepository(AlumniConnection)
        .createQueryBuilder("connection")
        .innerJoin(User, "requester", "requester.user_id = connection.requester_id")
        .innerJoin(User, "receiver", "receiver.user_id = connection.receiver_id")
        .innerJoin(
          AlumniProfile,
          "requesterProfile",
          "requesterProfile.user_id = requester.user_id",
        )
        .innerJoin(
          AlumniProfile,
          "receiverProfile",
          "receiverProfile.user_id = receiver.user_id",
        )
        .select([
          "connection.connection_id AS id",
          "connection.requester_id AS requesterId",
          "connection.receiver_id AS receiverId",
          "connection.status AS status",
          "connection.created_at AS createdAt",
          "requester.name AS requesterName",
          "receiver.name AS receiverName",
        ])
        .where(
          "(connection.requester_id = :userId OR connection.receiver_id = :userId)",
          { userId: req.user!.userId },
        )
        .andWhere("requester.role = :alumniRole AND receiver.role = :alumniRole", {
          alumniRole: UserRole.ALUMNI,
        })
        .andWhere("requester.is_active = :active AND receiver.is_active = :active", {
          active: true,
        })
        .andWhere(
          "requesterProfile.is_approved = :approved AND receiverProfile.is_approved = :approved",
          { approved: true },
        )
        .orderBy("connection.created_at", "DESC")
        .getRawMany();
      const network = connections
        .filter((connection) => connection.status === ConnectionStatus.ACCEPTED)
        .map((connection) => ({
          id: connection.id,
          userId:
            Number(connection.requesterId) === req.user!.userId
              ? connection.receiverId
              : connection.requesterId,
          name:
            Number(connection.requesterId) === req.user!.userId
              ? connection.receiverName
              : connection.requesterName,
        }));
      return res.status(200).json({
        connections: connections.map((connection) => ({
          ...connection,
          id: Number(connection.id),
          requesterId: Number(connection.requesterId),
          receiverId: Number(connection.receiverId),
        })),
        network,
      });
    } catch (error) {
      console.error("List Alumni Connections Error:", error);
      return res.status(500).json({ message: "Unable to load your network." });
    }
  },
);

router.post(
  "/:userId",
  authenticate(["alumni"]),
  async (req: AuthenticatedRequest<{ userId: string }>, res: Response) => {
    const receiverId = Number(req.params.userId);
    const requesterId = req.user!.userId;
    if (!Number.isSafeInteger(receiverId) || receiverId < 1 || receiverId === requesterId) {
      return res.status(400).json({ message: "Choose a valid alumni to connect with." });
    }
    try {
      const profileRepository = AppDataSource.getRepository(AlumniProfile);
      const userRepository = AppDataSource.getRepository(User);
      const [requesterProfile, receiverProfile, receiver] = await Promise.all([
        profileRepository.findOneBy({ user_id: requesterId }),
        profileRepository.findOneBy({ user_id: receiverId }),
        userRepository.findOneBy({ user_id: receiverId, role: UserRole.ALUMNI, is_active: true }),
      ]);
      if (!requesterProfile?.is_approved || !receiverProfile?.is_approved || !receiver) {
        return res.status(403).json({ message: "Connections are available between approved alumni." });
      }
      const created = await AppDataSource.transaction(async (manager) => {
        await manager.getRepository(User).findOne({
          where: { user_id: Math.min(requesterId, receiverId) },
          lock: { mode: "pessimistic_write" },
        });
        const repository = manager.getRepository(AlumniConnection);
        const existing = await repository
          .createQueryBuilder("connection")
          .where(
            "(connection.requester_id = :requesterId AND connection.receiver_id = :receiverId) OR " +
              "(connection.requester_id = :receiverId AND connection.receiver_id = :requesterId)",
            { requesterId, receiverId },
          )
          .getOne();
        if (existing) return false;
        await repository.save(
          repository.create({
            requester_id: requesterId,
            receiver_id: receiverId,
            status: ConnectionStatus.PENDING,
          }),
        );
        return true;
      });
      if (!created) {
        return res.status(409).json({ message: "A connection request already exists." });
      }
      return res.status(201).json({ message: "Connection request sent." });
    } catch (error) {
      console.error("Create Alumni Connection Error:", error);
      return res.status(500).json({ message: "Unable to send the connection request." });
    }
  },
);

router.put(
  "/:connectionId",
  authenticate(["alumni"]),
  async (req: AuthenticatedRequest<{ connectionId: string }>, res: Response) => {
    const connectionId = Number(req.params.connectionId);
    const { status } = req.body ?? {};
    if (
      !Number.isSafeInteger(connectionId) ||
      connectionId < 1 ||
      (status !== ConnectionStatus.ACCEPTED && status !== ConnectionStatus.REJECTED)
    ) {
      return res.status(400).json({ message: "Choose accept or reject for a valid request." });
    }
    try {
      const repository = AppDataSource.getRepository(AlumniConnection);
      const connection = await repository.findOneBy({
        connection_id: connectionId,
        receiver_id: req.user!.userId,
        status: ConnectionStatus.PENDING,
      });
      if (!connection) {
        return res.status(404).json({ message: "Incoming connection request not found." });
      }
      connection.status = status;
      await repository.save(connection);
      return res.status(200).json({ message: `Connection request ${status}.` });
    } catch (error) {
      console.error("Respond to Alumni Connection Error:", error);
      return res.status(500).json({ message: "Unable to respond to the connection request." });
    }
  },
);

export default router;

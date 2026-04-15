import { Router, type IRouter } from "express";
import healthRouter from "./health";
import sepsisRouter from "./sepsis";

const router: IRouter = Router();

router.use(healthRouter);
router.use(sepsisRouter);

export default router;

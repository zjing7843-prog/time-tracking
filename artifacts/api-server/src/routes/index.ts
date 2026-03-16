import { Router, type IRouter } from "express";
import healthRouter from "./health";
import billingRouter from "./billing";
import addinRouter from "./addin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(billingRouter);
router.use(addinRouter);

export default router;

import express from 'express';
import session from 'express-session';
import helmet from 'helmet';
import cors from 'cors';
import config from './config';
import { SECURITY, SESSION_COOKIE_OPTIONS } from './config/constants';
import routes from './routes';
import { errorHandler } from './middlewares/errorHandler';
import reportRoutes from './routes/report.routes';

const app = express();

if (config.nodeEnv === 'production') {
  app.set('trust proxy', 1);
}

app.use(helmet());
app.use(
  cors({
    origin: config.frontendUrl,
    credentials: true,
  })
);
app.use(express.json());

app.use(
  session({
    name: SECURITY.SESSION_COOKIE_NAME,
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      ...SESSION_COOKIE_OPTIONS,
      maxAge: SECURITY.SESSION_TIMEOUT_MS,
    },
  })
);

app.use('/api', routes);

app.use(errorHandler);

app.use('/api/reports', reportRoutes);

export default app;

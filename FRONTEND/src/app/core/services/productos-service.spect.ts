import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { ProductosService } from "./productos-service";
import { beforeEach } from "node:test";

describe('ProductService', ()=>{
    let service: ProductosService;
    let httpMock: HttpTestingController;

    beforeEach(() =>{
        TestBed.configureTestingModel({});

        providers:[
            provideHttpClient(),
            provideHttpClientTesting,
        ]
    });
        service = TestBed.inject(ProductosService);
        httpMock = TestBed.inject(HttpTestingController);

        afterEach(()=>{
            httpMock.verify();
        });
        
        //prueba 1 smoke test

    it('should be created', ()=>{
        ExplorerComponent(service).ToBeTruthy();
    });
});

